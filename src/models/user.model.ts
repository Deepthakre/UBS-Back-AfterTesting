import { Schema, model, Document, Types } from 'mongoose';

export type Role = 'user' | 'admin' | 'business';
export type UserStatus = 'pending' | 'active' | 'suspended';
export type VerificationStatus = 'unverified' | 'pending' | 'verified';
export type Gender = 'male' | 'female' | 'other';
export type EmploymentStatus = 'employed' | 'self_employed' | 'unemployed' | 'student' | 'homemaker';

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email?: string;
  phone: string; // stored as 10-digit Indian mobile number, without country code
  countryCode: string;
  role: Role;
  status: UserStatus;
  verificationStatus: VerificationStatus;
  isPhoneVerified: boolean;
  trustScore: number;
  profileCompletionPct: number;
  avatar?: string;
  dateOfBirth?: Date;
  gender?: Gender;
  homeState?: string;
  homeDistrict?: string;
  currentCity?: string;
  employmentStatus?: EmploymentStatus;
  highestQualification?: string;
  skills: string[];
  language: string;
  theme: string;
  isOnboarded: boolean;
  lastActiveAt?: Date;
  pushTokens: string[]; // Expo push tokens — one per device, deduplicated
  ubsId?: string; // unique public ID, e.g. UBS-MH-2026-K7X9P2
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true, // allows multiple docs with no email
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Invalid Indian mobile number'],
    },
    countryCode: {
      type: String,
      default: '+91',
    },
    role: {
      type: String,
      enum: ['user', 'admin' ,'business'],
      default: 'user',
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'suspended'],
      default: 'pending',
    },
    verificationStatus: {
      type: String,
      enum: ['unverified', 'pending', 'verified'],
      default: 'unverified',
    },
    isPhoneVerified: {
      type: Boolean,
      default: false,
    },
    trustScore: { type: Number, default: 0 },
    profileCompletionPct: { type: Number, default: 20 },
    avatar: { type: String },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['male', 'female', 'other'] },
    homeState: { type: String },
    homeDistrict: { type: String },
    currentCity: { type: String },
    employmentStatus: {
      type: String,
      enum: ['employed', 'self_employed', 'unemployed', 'student', 'homemaker'],
    },
    highestQualification: { type: String },
    skills: { type: [String], default: [] },
    language: { type: String, default: 'hi' },
    theme: { type: String, default: 'light' },
    isOnboarded: { type: Boolean, default: false },
    lastActiveAt: { type: Date },
    pushTokens: { type: [String], default: [] },
    ubsId: { type: String, unique: true, sparse: true, index: true },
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

// Note: unique indexes for `phone` and `email` are already created via the
// `unique: true` field options above — no need to redeclare them here
// (avoids Mongoose duplicate-index warnings).

export const UserModel = model<IUser>('User', userSchema);
