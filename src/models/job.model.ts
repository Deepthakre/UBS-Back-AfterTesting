import { Schema, model, Document, Types } from 'mongoose';

export type JobCategory =
  | 'construction' | 'factory' | 'household' | 'driver' | 'security'
  | 'retail' | 'hospitality' | 'healthcare' | 'it' | 'finance'
  | 'agriculture' | 'education' | 'transport' | 'other';

export type JobType = 'full_time' | 'part_time' | 'contract' | 'gig' | 'internship';
export type SalaryPeriod = 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface IJobLocation {
  city: string;
  state: string;
  address: string;
  isRemote: boolean;
}

export interface IJobSalary {
  min: number;
  max: number;
  currency: string;
  period: SalaryPeriod;
}

export interface IJob extends Document {
  _id: Types.ObjectId;
  employer: Types.ObjectId; // ref User (role: business) who posted this
  business: Types.ObjectId; // ref Business — used for company name/logo/verified badge

  title: string;
  company: string;
  companyLogo?: string;
  category: JobCategory;
  type: JobType;
  description: string;
  requirements: string[];
  benefits: string[];
  salary: IJobSalary;
  location: IJobLocation;
  skills: string[];
  language: string[];
  openings: number;
  applicantsCount: number;
  experienceRequired: number;
  educationRequired: string;
  contactPerson?: string;

  isubsVerified: boolean; // true because only an approved (verified) business can post
  isUrgent: boolean;
  isActive: boolean;
  reportCount: number;
  rating: number;

  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const jobSchema = new Schema<IJob>(
  {
    employer: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },

    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 100 },
    company: { type: String, required: true, trim: true },
    companyLogo: { type: String, trim: true },

    category: {
      type: String,
      required: true,
      enum: [
        'construction', 'factory', 'household', 'driver', 'security',
        'retail', 'hospitality', 'healthcare', 'it', 'finance',
        'agriculture', 'education', 'transport', 'other',
      ],
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: ['full_time', 'part_time', 'contract', 'gig', 'internship'],
    },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    requirements: { type: [String], default: [] },
    benefits: { type: [String], default: [] },

    salary: {
      min: { type: Number, required: true, min: 1 },
      max: { type: Number, required: true, min: 1 },
      currency: { type: String, default: 'INR' },
      period: { type: String, enum: ['hourly', 'daily', 'weekly', 'monthly', 'yearly'], required: true },
    },

    location: {
      city: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      address: { type: String, required: true, trim: true },
      isRemote: { type: Boolean, default: false },
    },

    skills: { type: [String], default: [] },
    language: { type: [String], default: ['hi'] },

    openings: { type: Number, required: true, min: 1, max: 10000, default: 1 },
    applicantsCount: { type: Number, default: 0 },
    experienceRequired: { type: Number, required: true, min: 0, max: 50, default: 0 },
    educationRequired: { type: String, required: true, trim: true },
    contactPerson: { type: String, trim: true },

    isubsVerified: { type: Boolean, default: true },
    isUrgent: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    reportCount: { type: Number, default: 0 },
    rating: { type: Number, default: 0 },

    expiresAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = ret._id;
        ret.postedAt = (ret as any).createdAt;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

jobSchema.index(
  { title: 'text', company: 'text', description: 'text' },
  { language_override: 'textSearchLanguage' }
);
jobSchema.index({ createdAt: -1 });

export const JobModel = model<IJob>('Job', jobSchema);

