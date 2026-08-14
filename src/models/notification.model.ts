import { Schema, model, Document, Types } from 'mongoose';

export type NotificationType =
  | 'new_job'
  | 'job_application'
  | 'application_status'
  | 'business_approved'
  | 'business_rejected'
  | 'system';

export interface INotification extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId; // ref User — who this notification is for
  type: NotificationType;
  title: string;
  body: string;
  isRead: boolean;
  actionUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      required: true,
      enum: ['new_job', 'job_application', 'application_status', 'business_approved', 'business_rejected', 'system'],
    },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    body: { type: String, required: true, trim: true, maxlength: 500 },
    isRead: { type: Boolean, default: false, index: true },
    actionUrl: { type: String, trim: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = ret._id;
        ret.createdAt = (ret.createdAt as Date)?.toISOString?.() ?? ret.createdAt;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Newest-first per-user listing, and fast unread-count lookups.
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, isRead: 1 });

export const NotificationModel = model<INotification>('Notification', notificationSchema);