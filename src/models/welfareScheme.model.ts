import { Schema, model, Document, Types } from 'mongoose';

export type SchemeCategory =
  | 'health' | 'pension' | 'education' | 'housing' | 'labour'
  | 'women' | 'disability' | 'insurance' | 'employment' | 'other';

export interface IWelfareScheme extends Document {
  _id: Types.ObjectId;
  name: string;
  nameHi: string;
  category: SchemeCategory;
  icon: string; // emoji fallback, e.g. "🏥"
  image?: string; // optional Cloudinary illustration/banner
  shortDescription: string;
  about: string;
  benefits: string[];
  eligibility: string[];
  requiredDocuments: string[];
  howToApply: string[];
  financialBenefits?: string;
  importantNotes?: string;
  officialWebsite?: string;
  applyLink?: string;
  pdfLink?: string;
  helplineNumber?: string;
  lastUpdated: Date;
  isActive: boolean;
  viewCount: number;
  createdBy: Types.ObjectId; // ref User (admin)
  createdAt: Date;
  updatedAt: Date;
}

const welfareSchemeSchema = new Schema<IWelfareScheme>(
  {
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 150 },
    nameHi: { type: String, required: true, trim: true, maxlength: 150 },
    category: {
      type: String,
      required: true,
      enum: [
        'health', 'pension', 'education', 'housing', 'labour',
        'women', 'disability', 'insurance', 'employment', 'other',
      ],
      index: true,
    },
    icon: { type: String, default: '📋' },
    image: { type: String, trim: true },
    shortDescription: { type: String, required: true, trim: true, maxlength: 300 },
    about: { type: String, required: true, trim: true, maxlength: 5000 },
    benefits: { type: [String], default: [] },
    eligibility: { type: [String], default: [] },
    requiredDocuments: { type: [String], default: [] },
    howToApply: { type: [String], default: [] },
    financialBenefits: { type: String, trim: true, maxlength: 2000 },
    importantNotes: { type: String, trim: true, maxlength: 2000 },
    officialWebsite: { type: String, trim: true },
    applyLink: { type: String, trim: true },
    pdfLink: { type: String, trim: true },
    helplineNumber: { type: String, trim: true },
    lastUpdated: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true, index: true },
    viewCount: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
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

welfareSchemeSchema.index({ name: 'text', nameHi: 'text', shortDescription: 'text' }, { language_override: 'textSearchLanguage' });
welfareSchemeSchema.index({ createdAt: -1 });

export const WelfareSchemeModel = model<IWelfareScheme>('WelfareScheme', welfareSchemeSchema);
