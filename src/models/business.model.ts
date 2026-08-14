import { Schema, model, Document, Types } from 'mongoose';

// ============================================================
// Enums / literal types
// ============================================================
export type BusinessVerificationStatus = 'pending_review' | 'approved' | 'rejected';

export type BusinessType =
  | 'retail'
  | 'restaurant'
  | 'it_company'
  | 'salon'
  | 'hospital'
  | 'education'
  | 'manufacturing'
  | 'real_estate'
  | 'finance'
  | 'transport'
  | 'agriculture'
  | 'other';

export type WorkingDay = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

// ============================================================
// Sub-document interfaces (mirrors the 7 form sections 1:1)
// ============================================================
export interface IBusinessAddress {
  country: string;
  state: string;
  city: string;
  areaLocality: string;
  completeAddress: string;
  pinCode: string;
  landmark?: string;
}

export interface IBusinessContact {
  businessPhone: string;
  businessEmail: string;
  website?: string;
  whatsappNumber?: string;
}

export interface IBusinessTiming {
  openingTime: string; // "09:00" 24h format, validated in Zod
  closingTime: string; // "18:00"
  workingDays: WorkingDay[];
  isOpen24x7: boolean;
}

export interface IBusinessVerificationDocs {
  gstNumber?: string;
  panNumber?: string;
  registrationNumber?: string;
  licenseDocumentUrl?: string; // uploaded file URL (S3/Cloudinary key)
}

export interface IBusinessMedia {
  logoUrl?: string;
  coverImageUrl?: string;
  photoUrls: string[]; // max enforced in Zod/controller, not schema
}

export interface IBusiness extends Document {
  _id: Types.ObjectId;
  owner: Types.ObjectId; // ref User — the account that submitted this application

  // 1. Basic Business Information
  businessName: string;
  businessType: BusinessType;
  businessCategory: string;
  businessDescription: string;
  yearEstablished?: number;

  // 2. Owner Information (duplicated from User at submit-time — business
  // owner details can differ slightly from the account holder's profile,
  // e.g. a manager submitting on behalf of the actual owner)
  ownerName: string;
  ownerEmail: string;
  ownerMobile: string; // OTP-verified before submission is accepted
  ownerMobileAlternate?: string;
  isOwnerMobileVerified: boolean;

  // 3. Business Address
  address: IBusinessAddress;

  // 4. Contact Details
  contact: IBusinessContact;

  // 5. Business Timing
  timing: IBusinessTiming;

  // 6. Business Verification (sensitive — see field-level notes below)
  verification: IBusinessVerificationDocs;

  // 7. Media
  media: IBusinessMedia;

  // ---- Admin moderation state ----
  status: BusinessVerificationStatus;
  reviewedBy?: Types.ObjectId; // ref User (admin)
  reviewedAt?: Date;
  rejectionReason?: string;

  viewCount: number; // incremented each time the public directory detail page is viewed
  rating: number; // 0-5, reserved for a future reviews system

  createdAt: Date;
  updatedAt: Date;
}

// ============================================================
// Sub-schemas
// ============================================================
const addressSchema = new Schema<IBusinessAddress>(
  {
    country: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    areaLocality: { type: String, required: true, trim: true },
    completeAddress: { type: String, required: true, trim: true, maxlength: 500 },
    pinCode: { type: String, required: true, trim: true, match: /^\d{4,10}$/ },
    landmark: { type: String, trim: true, maxlength: 200 },
  },
  { _id: false }
);

const contactSchema = new Schema<IBusinessContact>(
  {
    businessPhone: { type: String, required: true, trim: true },
    businessEmail: { type: String, required: true, trim: true, lowercase: true },
    website: { type: String, trim: true },
    whatsappNumber: { type: String, trim: true },
  },
  { _id: false }
);

const timingSchema = new Schema<IBusinessTiming>(
  {
    openingTime: { type: String, required: true },
    closingTime: { type: String, required: true },
    workingDays: {
      type: [String],
      enum: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      default: [],
    },
    isOpen24x7: { type: Boolean, default: false },
  },
  { _id: false }
);

// NOTE on security: GST/PAN/registration numbers are government identity
// numbers — sensitive PII. They are stored as plain fields here (needed
// for admin review in plaintext), but:
//   - never returned by the public/business-facing serializer (see
//     business.service.ts `toPublicBusinessJSON`)
//   - only exposed to the owner themselves and to `admin` role via the
//     dedicated admin review endpoints
//   - the collection should have field-level encryption at rest enabled
//     at the MongoDB/Atlas layer for defense-in-depth (ops-level config,
//     not application code)
const verificationSchema = new Schema<IBusinessVerificationDocs>(
  {
    gstNumber: { type: String, trim: true, uppercase: true },
    panNumber: { type: String, trim: true, uppercase: true },
    registrationNumber: { type: String, trim: true },
    licenseDocumentUrl: { type: String, trim: true },
  },
  { _id: false }
);

const mediaSchema = new Schema<IBusinessMedia>(
  {
    logoUrl: { type: String, trim: true },
    coverImageUrl: { type: String, trim: true },
    photoUrls: { type: [String], default: [] },
  },
  { _id: false }
);

// ============================================================
// Main schema
// ============================================================
const businessSchema = new Schema<IBusiness>(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },

    businessName: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
    businessType: {
      type: String,
      required: true,
      enum: [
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
      ],
    },
    businessCategory: { type: String, required: true, trim: true, maxlength: 100 },
    businessDescription: { type: String, required: true, trim: true, maxlength: 2000 },
    yearEstablished: { type: Number, min: 1800, max: new Date().getFullYear() },

    ownerName: { type: String, required: true, trim: true, maxlength: 100 },
    ownerEmail: { type: String, required: true, trim: true, lowercase: true },
    ownerMobile: { type: String, required: true, trim: true, match: /^[6-9]\d{9}$/ },
    ownerMobileAlternate: { type: String, trim: true, match: /^[6-9]\d{9}$/ },
    isOwnerMobileVerified: { type: Boolean, default: false },

    address: { type: addressSchema, required: true },
    contact: { type: contactSchema, required: true },
    timing: { type: timingSchema, required: true },
    verification: { type: verificationSchema, default: {} },
    media: { type: mediaSchema, default: { photoUrls: [] } },

    status: {
      type: String,
      enum: ['pending_review', 'approved', 'rejected'],
      default: 'pending_review',
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    viewCount: { type: Number, default: 0 },
    rating: { type: Number, default: 0, min: 0, max: 5 },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// One business application per user for now (see Module design notes —
// extend later if multi-outlet support is needed).
businessSchema.index({ owner: 1 }, { unique: true });
businessSchema.index({ businessName: 'text', businessCategory: 'text' });

export const BusinessModel = model<IBusiness>('Business', businessSchema);
