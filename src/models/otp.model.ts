import { Schema, model, Document, Types } from 'mongoose';

export type OtpPurpose = 'register' | 'login' | 'change_phone' | 'business_verify';

export interface IOtp extends Document {
  _id: Types.ObjectId;
  phone: string;
  otpHash: string;
  purpose: OtpPurpose;
  attempts: number;
  consumed: boolean;
  expiresAt: Date;
  createdAt: Date;
}

const otpSchema = new Schema<IOtp>(
  {
    phone: { type: String, required: true, index: true },
    otpHash: { type: String, required: true },
    purpose: {
      type: String,
    enum: ['register', 'login', 'change_phone', 'business_verify'],
      required: true,
    },
    attempts: { type: Number, default: 0 },
    consumed: { type: Boolean, default: false },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// TTL index — expired OTP documents are auto-purged by MongoDB.
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpSchema.index({ phone: 1, purpose: 1, createdAt: -1 });

export const OtpModel = model<IOtp>('Otp', otpSchema);
