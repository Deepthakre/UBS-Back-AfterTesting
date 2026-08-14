import { Schema, model, Document, Types } from 'mongoose';

export type LearningCategory =
  | 'rights' | 'government_schemes' | 'digital_skills' | 'banking'
  | 'fraud_awareness' | 'health' | 'business' | 'other';

export type LearningFormat = 'video' | 'article' | 'quiz' | 'infographic' | 'podcast';

export interface ILearningContent extends Document {
  _id: Types.ObjectId;
  title: string;
  description: string;
  category: LearningCategory;
  format: LearningFormat;
  language: string;
  duration: number; // minutes
  thumbnailUrl?: string;
  videoUrl: string; // Cloudinary secure URL — playable and directly downloadable
  authorId: Types.ObjectId; // ref User (the admin who uploaded it)
  authorName: string;
  viewCount: number;
  likeCount: number;
  completionCount: number;
  rating: number;
  tags: string[];
  isFeatured: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const learningContentSchema = new Schema<ILearningContent>(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 150 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 3000 },
    category: {
      type: String,
      required: true,
      enum: [
        'rights', 'government_schemes', 'digital_skills', 'banking',
        'fraud_awareness', 'health', 'business', 'other',
      ],
      index: true,
    },
    format: { type: String, enum: ['video', 'article', 'quiz', 'infographic', 'podcast'], default: 'video' },
    language: { type: String, default: 'hi' },
    duration: { type: Number, default: 0, min: 0 },
    thumbnailUrl: { type: String, trim: true },
    videoUrl: { type: String, required: true, trim: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true, trim: true },
    viewCount: { type: Number, default: 0 },
    likeCount: { type: Number, default: 0 },
    completionCount: { type: Number, default: 0 },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    tags: { type: [String], default: [] },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = ret._id;
        // Aliases so the response matches the frontend's `LearningContent`
        // type field names exactly — avoids undefined-field crashes on
        // the client (e.g. `item.views.toLocaleString()`).
        ret.contentUrl = (ret as any).videoUrl;
        ret.thumbnail = (ret as any).thumbnailUrl;
        ret.views = (ret as any).viewCount ?? 0;
        ret.likes = (ret as any).likeCount ?? 0;
        ret.completions = (ret as any).completionCount ?? 0;
        ret.bookmarks = 0; // bookmarking is a local/client-only feature for now, no backend counter yet
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

learningContentSchema.index({ title: 'text', description: 'text' }, { language_override: 'textSearchLanguage' });
learningContentSchema.index({ createdAt: -1 });

export const LearningContentModel = model<ILearningContent>('LearningContent', learningContentSchema);
