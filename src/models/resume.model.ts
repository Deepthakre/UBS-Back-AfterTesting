import { Schema, model, Types } from 'mongoose';

interface IExperience {
  position: string;
  company: string;
  location?: string;
  startDate?: string;
  endDate?: string;
 isCurrentJob?: boolean;
}

interface IEducation {
  degree: string;
  institution: string;
  field: string;
  startYear?: string;
  endYear?: string;
}

export interface IResume {
  user: Types.ObjectId;
  title: string;
  objective?: string;
  skills: string[];
  experience: IExperience[];
  education: IEducation[];
  createdAt: Date;
  updatedAt: Date;
}

const experienceSchema = new Schema<IExperience>(
  {
    position: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    location: { type: String, trim: true },
    startDate: { type: String, trim: true },
    endDate: { type: String, trim: true },
    isCurrentJob: { type: Boolean, default: false },
  },
  { _id: false }
);

const educationSchema = new Schema<IEducation>(
  {
    degree: { type: String, required: true, trim: true },
    institution: { type: String, required: true, trim: true },
    field: { type: String, required: true, trim: true },
    startYear: { type: String, trim: true },
    endYear: { type: String, trim: true },
  },
  { _id: false }
);

const resumeSchema = new Schema<IResume>(
  {
    // one resume per user — 1:1 relationship
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    objective: { type: String, trim: true, maxlength: 1000 },
    skills: {
      type: [String],
      default: [],
      validate: {
        validator: (arr: string[]) => arr.length <= 30,
        message: 'Maximum 30 skills allowed',
      },
    },
    experience: { type: [experienceSchema], default: [] },
    education: { type: [educationSchema], default: [] },
  },
  { timestamps: true }
);

export const ResumeModel = model<IResume>('Resume', resumeSchema);