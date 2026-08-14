import { Schema, model, Document, Types } from 'mongoose';

export type ApplicationStatus = 'applied' | 'shortlisted' | 'hired' | 'rejected';

export interface IJobApplication extends Document {
  _id: Types.ObjectId;
  job: Types.ObjectId; // ref Job
  applicant: Types.ObjectId; // ref User (who applied)
  employer: Types.ObjectId; // ref User (denormalized from job.employer, for fast employer-side queries)
  status: ApplicationStatus;
  coverNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const jobApplicationSchema = new Schema<IJobApplication>(
  {
    job: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    applicant: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    employer: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['applied', 'shortlisted', 'hired', 'rejected'],
      default: 'applied',
      index: true,
    },
    coverNote: { type: String, trim: true, maxlength: 1000 },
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

// A user can only apply once to the same job.
jobApplicationSchema.index({ job: 1, applicant: 1 }, { unique: true });

export const JobApplicationModel = model<IJobApplication>('JobApplication', jobApplicationSchema);