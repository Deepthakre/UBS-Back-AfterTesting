import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import {
  createLearningContent,
  listLearningContent,
  getLearningContentById,
  updateLearningContent,
  deleteLearningContent,
  markContentCompleted,
} from '../services/learningContent.service';
import { CreateLearningContentInput, UpdateLearningContentInput } from '../validators/learningContent.validator';
import { findUserById } from '../services/user.service';

// ===================================================================
// POST /pathshala/admin/upload-video   (field: "file")
// Admin-only. Uploads the lesson video to Cloudinary, returns its URL.
// ===================================================================
export const uploadVideoFile = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw ApiError.badRequest('No video file uploaded');
  const url = (req.file as Express.Multer.File & { path: string }).path;
  res.status(200).json(new ApiResponse(200, 'Video uploaded', { url }));
});

// ===================================================================
// POST /pathshala/admin/upload-thumbnail   (field: "file")
// Admin-only. Uploads an optional thumbnail image, returns its URL.
// ===================================================================
export const uploadThumbnailFile = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw ApiError.badRequest('No thumbnail uploaded');
  const url = (req.file as Express.Multer.File & { path: string }).path;
  res.status(200).json(new ApiResponse(200, 'Thumbnail uploaded', { url }));
});

// ===================================================================
// POST /pathshala/admin/content
// Admin-only. Creates a new lesson entry (after video/thumbnail have
// already been uploaded and their URLs collected).
// ===================================================================
export const createContent = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body as CreateLearningContentInput;
  const admin = await findUserById(req.user!.id);
  if (!admin) throw ApiError.notFound('User not found');

  const content = await createLearningContent({
    authorId: req.user!.id,
    authorName: admin.name,
    data,
  });

  res.status(201).json(new ApiResponse(201, 'Lesson published successfully', content.toJSON()));
});

// ===================================================================
// GET /pathshala/content?page=&limit=&category=&search=
// Public — active lessons only, paginated + category filter + search.
// ===================================================================
export const getContentList = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const category = req.query.category as string | undefined;
  const search = req.query.search as string | undefined;

  const { items, pagination } = await listLearningContent({ page, limit, category, search });
  res.status(200).json(new ApiResponse(200, 'Lessons fetched', { items, pagination }));
});

// ===================================================================
// GET /pathshala/content/:id
// Public — single lesson detail (increments view count).
// ===================================================================
export const getContentDetail = asyncHandler(async (req: Request, res: Response) => {
  const content = await getLearningContentById(req.params.id, true);
  res.status(200).json(new ApiResponse(200, 'Lesson fetched', content));
});

// ===================================================================
// POST /pathshala/content/:id/complete
// Any authenticated user — marks a lesson as completed (for stats).
// ===================================================================
export const completeContent = asyncHandler(async (req: Request, res: Response) => {
  const content = await markContentCompleted(req.params.id);
  res.status(200).json(new ApiResponse(200, 'Marked as completed', content));
});

// ===================================================================
// GET /pathshala/admin/content?page=&limit=&category=&search=
// Admin-only — includes inactive lessons too, for management.
// ===================================================================
export const adminGetContentList = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const category = req.query.category as string | undefined;
  const search = req.query.search as string | undefined;

  const { items, pagination } = await listLearningContent({ page, limit, category, search, activeOnly: false });
  res.status(200).json(new ApiResponse(200, 'Lessons fetched', { items, pagination }));
});

// ===================================================================
// PATCH /pathshala/admin/content/:id
// Admin-only. Edits an existing lesson (title/description/category/etc).
// ===================================================================
export const adminUpdateContent = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body as UpdateLearningContentInput;
  const content = await updateLearningContent(req.params.id, data);
  res.status(200).json(new ApiResponse(200, 'Lesson updated', content));
});

// ===================================================================
// DELETE /pathshala/admin/content/:id
// Admin-only. Permanently removes a lesson.
// ===================================================================
export const adminDeleteContent = asyncHandler(async (req: Request, res: Response) => {
  await deleteLearningContent(req.params.id);
  res.status(200).json(new ApiResponse(200, 'Lesson deleted'));
});
