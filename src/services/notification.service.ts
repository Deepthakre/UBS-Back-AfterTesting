import { NotificationModel, NotificationType } from '../models/notification.model';

interface NotificationInput {
  type: NotificationType;
  title: string;
  body: string;
  actionUrl?: string;
}

/**
 * Persists one in-app notification for a single user. Call this
 * alongside (not instead of) your existing sendPushToUser(...) calls —
 * push is the instant device banner, this is the permanent history
 * that the /notifications screen reads.
 */
export const createNotification = async (userId: string, input: NotificationInput) => {
  return NotificationModel.create({ user: userId, ...input });
};

/**
 * Same idea, but bulk — for broadcasts like "new job posted".
 * Uses insertMany for efficiency when notifying many users at once.
 */
export const createNotificationsForUsers = async (userIds: string[], input: NotificationInput) => {
  if (userIds.length === 0) return;
  const docs = userIds.map((userId) => ({ user: userId, ...input }));
  return NotificationModel.insertMany(docs, { ordered: false });
};

export const listNotificationsForUser = async (
  userId: string,
  { page, limit }: { page: number; limit: number }
) => {
  const skip = (page - 1) * limit;
  const [items, total, unreadCount] = await Promise.all([
    NotificationModel.find({ user: userId }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    NotificationModel.countDocuments({ user: userId }),
    NotificationModel.countDocuments({ user: userId, isRead: false }),
  ]);
  return {
    items: items.map((n) => n.toJSON()),
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: skip + items.length < total,
      hasPrevPage: page > 1,
    },
  };
};

export const markNotificationRead = async (userId: string, notificationId: string) => {
  return NotificationModel.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { isRead: true } },
    { new: true }
  );
};

export const markAllNotificationsRead = async (userId: string) => {
  await NotificationModel.updateMany({ user: userId, isRead: false }, { $set: { isRead: true } });
};