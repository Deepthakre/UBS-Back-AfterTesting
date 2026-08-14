import { Schema, model, Document, Types } from 'mongoose';

export type ProfessionalType = 'lawyer' | 'ca';

export interface IProfessional extends Document {
  _id: Types.ObjectId;
  type: ProfessionalType;
  name: string;
  photo?: string; // Cloudinary URL or an emoji fallback like the mock data used
  phone: string; // used for both "Call" and as WhatsApp fallback
  whatsappNumber?: string;
  licenseNumber: string; // Bar Council number (lawyer) or ICAI membership number (CA)
  specializations: string[];
  experience: number; // years
  location: string; // free-text "City, State"
  languages: string[];
  bio: string;
  isAvailable: boolean;
  isVerified: boolean;
  isActive: boolean; // admin can hide without deleting
  addedBy: Types.ObjectId; // ref User (admin)
  createdAt: Date;
  updatedAt: Date;
}

const professionalSchema = new Schema<IProfessional>(
  {
    type: { type: String, enum: ['lawyer', 'ca'], required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    photo: { type: String, trim: true },
    phone: { type: String, required: true, trim: true, match: /^[6-9]\d{9}$/ },
    whatsappNumber: { type: String, trim: true, match: /^[6-9]\d{9}$/ },
    licenseNumber: { type: String, required: true, trim: true },
    specializations: { type: [String], default: [] },
    experience: { type: Number, required: true, min: 0, max: 60 },
    location: { type: String, required: true, trim: true },
    languages: { type: [String], default: ['hi'] },
    bio: { type: String, required: true, trim: true, maxlength: 1000 },
    isAvailable: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: true }, // admin-added => verified by default
    isActive: { type: Boolean, default: true, index: true },
    addedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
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

professionalSchema.index({ name: 'text', location: 'text' }, { language_override: 'textSearchLanguage' });

export const ProfessionalModel = model<IProfessional>('Professional', professionalSchema);
