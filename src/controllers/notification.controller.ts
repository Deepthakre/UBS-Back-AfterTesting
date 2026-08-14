import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import {
  listNotificationsForUser,
  markNotificationRead,
  markAllNotificationsRead,
} from '../services/notification.service';

// GET /notifications?page=&limit=
export const getMyNotifications = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const result = await listNotificationsForUser(req.user!.id, { page, limit });
  res.status(200).json(new ApiResponse(200, 'Notifications fetched', result));
});

// PATCH /notifications/:id/read
export const markOneRead = asyncHandler(async (req: Request, res: Response) => {
  const notification = await markNotificationRead(req.user!.id, req.params.id);
  if (!notification) throw ApiError.notFound('Notification not found');
  res.status(200).json(new ApiResponse(200, 'Marked as read', notification.toJSON()));
});

// PATCH /notifications/read-all
export const markAllRead = asyncHandler(async (req: Request, res: Response) => {
  await markAllNotificationsRead(req.user!.id);
  res.status(200).json(new ApiResponse(200, 'All notifications marked as read', null));
});