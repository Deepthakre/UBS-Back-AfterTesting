import { z } from 'zod';

// Keep this file in sync with the frontend business-registration form —
// both must reject/accept the exact same inputs.

const phone = z
  .string({ required_error: 'Phone number is required' })
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

const optionalPhone = phone.optional().or(z.literal('').transform(() => undefined));

const email = z.string({ required_error: 'Email is required' }).trim().email('Enter a valid email address');

const timeString = z
  .string({ required_error: 'Time is required' })
  .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Enter time in HH:MM (24-hour) format');

const pinCode = z
  .string({ required_error: 'PIN code is required' })
  .trim()
  .regex(/^\d{4,10}$/, 'Enter a valid PIN/postal code');

const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

// ---- 1. Basic Business Information ----
const basicInfoSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name must be at least 2 characters').max(150),
  businessType: z.enum([
    'retail',
    'restaurant',
    'it_company',
    'salon',
    'hospital',
    'education',
    'manufacturing',
    'real_estate',
    'finance',
    'transport',
    'agriculture',
    'other',
  ]),
  businessCategory: z.string().trim().min(2, 'Business category is required').max(100),
  businessDescription: z.string().trim().min(20, 'Description must be at least 20 characters').max(2000),
  yearEstablished: z.coerce
    .number()
    .int()
    .min(1800)
    .max(new Date().getFullYear())
    .optional(),
});

// ---- 2. Owner Information ----
const ownerInfoSchema = z.object({
  ownerName: z
    .string()
    .trim()
    .min(2, 'Owner name must be at least 2 characters')
    .max(100)
    .regex(/^[a-zA-Z\u0900-\u097F ]+$/, 'Name can only contain letters'),
  ownerEmail: email,
  ownerMobile: phone,
  ownerMobileAlternate: optionalPhone,
});

// ---- 3. Business Address ----
const addressSchema = z.object({
  country: z.string().trim().min(2, 'Country is required'),
  state: z.string().trim().min(2, 'State is required'),
  city: z.string().trim().min(2, 'City is required'),
  areaLocality: z.string().trim().min(2, 'Area/Locality is required').max(150),
  completeAddress: z.string().trim().min(10, 'Complete address is required').max(500),
  pinCode,
  landmark: z.string().trim().max(200).optional(),
});

// ---- 4. Contact Details ----
const contactSchema = z.object({
  businessPhone: phone,
  businessEmail: email,
  website: z.string().trim().url('Enter a valid URL').optional().or(z.literal('').transform(() => undefined)),
  whatsappNumber: optionalPhone,
});

// ---- 5. Business Timing ----
const timingSchema = z
  .object({
    openingTime: timeString,
    closingTime: timeString,
    workingDays: z
      .array(z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']))
      .min(1, 'Select at least one working day'),
    isOpen24x7: z.boolean().default(false),
  })
  .refine(
    (data) => data.isOpen24x7 || data.openingTime < data.closingTime,
    { message: 'Closing time must be after opening time', path: ['closingTime'] }
  );

// ---- 6. Business Verification (all optional per requirements) ----
const verificationSchema = z.object({
  gstNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(gstRegex, 'Enter a valid GST number')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  panNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(panRegex, 'Enter a valid PAN number')
    .optional()
    .or(z.literal('').transform(() => undefined)),
   registrationNumber: z.string().trim().max(100).optional(),
    licenseDocumentUrl: z.string().trim().max(300).optional(),
});

// ---- 7. Media (all optional; upload endpoints validate file type/size separately) ----
const mediaSchema = z.object({
  logoUrl: z.string().trim().url().optional(),
  coverImageUrl: z.string().trim().url().optional(),
  photoUrls: z.array(z.string().trim().url()).max(10, 'Maximum 10 photos allowed').optional().default([]),
});

// ============================================================
// Full registration payload = all 7 sections combined
// ============================================================
export const businessRegistrationSchema = z.object({
  body: z.object({
    ...basicInfoSchema.shape,
    ...ownerInfoSchema.shape,
    address: addressSchema,
    contact: contactSchema,
    timing: timingSchema,
    verification: verificationSchema.optional().default({}),
    media: mediaSchema.optional().default({ photoUrls: [] }),
    deviceId: z.string().trim().min(4, 'deviceId is required').max(255),
  }),
});

// Owner mobile must be OTP-verified before the application can be
// submitted — this is a separate lightweight endpoint (reuses the same
// OTP infra as user auth, purpose: 'business_verify').
export const businessSendOtpSchema = z.object({
  body: z.object({ ownerMobile: phone }),
});

export const businessVerifyOtpSchema = z.object({
  body: z.object({
    ownerMobile: phone,
    otp: z.string().trim().length(6).regex(/^\d{6}$/, 'OTP must be 6 digits'),
  }),
});

// ---- Admin moderation ----
export const businessReviewSchema = z.object({
  body: z.object({
    action: z.enum(['approve', 'reject']),
    rejectionReason: z.string().trim().max(500).optional(),
  }),
}).refine(
  (data) => data.body.action !== 'reject' || Boolean(data.body.rejectionReason),
  { message: 'rejectionReason is required when rejecting', path: ['body', 'rejectionReason'] }
);

export type BusinessRegistrationInput = z.infer<typeof businessRegistrationSchema>['body'];
export type BusinessSendOtpInput = z.infer<typeof businessSendOtpSchema>['body'];
export type BusinessVerifyOtpInput = z.infer<typeof businessVerifyOtpSchema>['body'];
export type BusinessReviewInput = z.infer<typeof businessReviewSchema>['body'];