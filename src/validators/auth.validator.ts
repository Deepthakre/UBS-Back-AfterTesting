import { z } from 'zod';

// Keep these in sync with the frontend's `src/validators/index.ts`
// (phoneSchema, otpSchema, simpleRegisterSchema) so client & server
// validation never drift apart.

const phone = z
  .string({ required_error: 'Phone number is required' })
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

const otp = z
  .string({ required_error: 'OTP is required' })
  .trim()
  .length(6, 'OTP must be 6 digits')
  .regex(/^\d{6}$/, 'OTP must contain only digits');

const name = z
  .string({ required_error: 'Name is required' })
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name is too long')
  .regex(/^[a-zA-Z\u0900-\u097F ]+$/, 'Name can only contain letters');

const email = z.string().trim().email('Enter a valid email address');

const deviceId = z
  .string({ required_error: 'deviceId is required' })
  .trim()
  .min(4, 'deviceId is required')
  .max(255);

export const registerSchema = z.object({
  body: z.object({
    name,
    email,
    phone,
  }),
});

export const sendOtpSchema = z.object({
  body: z.object({
    phone,
    purpose: z.enum(['login', 'register']).default('login'),
  }),
});

export const verifyOtpSchema = z.object({
  body: z.object({
    phone,
    otp,
    deviceId,
    purpose: z.enum(['login', 'register']).default('login'),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string({ required_error: 'refreshToken is required' }).min(10),
    deviceId,
  }),
});

export const logoutSchema = z.object({
  body: z.object({
    refreshToken: z.string({ required_error: 'refreshToken is required' }).min(10),
  }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    name: name.optional(),
    email: email.optional(),
    dateOfBirth: z.string().trim().min(1).optional(),
    gender: z.enum(['male', 'female', 'other']).optional(),
    homeState: z.string().trim().min(1).max(100).optional(),
    homeDistrict: z.string().trim().min(1).max(100).optional(),
    currentCity: z.string().trim().min(1).max(100).optional(),
    employmentStatus: z.enum(['employed', 'self_employed', 'unemployed', 'student', 'homemaker']).optional(),
    highestQualification: z.string().trim().min(1).max(100).optional(),
    skills: z.array(z.string().trim().min(1)).max(30).optional(),
    language: z.enum(['en', 'hi', 'bho', 'mai', 'awa']).optional(),
  }),
});

export const changePhoneSendOtpSchema = z.object({
  body: z.object({
    newPhone: z
      .string()
      .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
  }),
});

export const changePhoneVerifySchema = z.object({
  body: z.object({
    newPhone: z
      .string()
      .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
    otp: z
      .string()
      .length(6, 'OTP must be 6 digits')
      .regex(/^\d+$/, 'OTP must contain only digits'),
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type SendOtpInput = z.infer<typeof sendOtpSchema>['body'];
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>['body'];
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>['body'];
export type LogoutInput = z.infer<typeof logoutSchema>['body'];
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>['body'];
