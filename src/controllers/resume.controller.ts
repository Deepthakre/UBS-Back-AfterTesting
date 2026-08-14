import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resumeSchema } from '../validators/resume.validator';
import { getResumeByUser, saveResume, deleteResume } from '../services/resume.service';
import { refreshTrustScore } from '../services/user.service';

// GET /resume/me — load saved resume (form auto-fill ke liye)
export const getMyResume = asyncHandler(async (req: Request, res: Response) => {
  const resume = await getResumeByUser(req.user!.id);
  // 404 nahi throw karte — naya user ho sakta hai jiska resume abhi tak hai hi nahi.
  // Frontend `data: null` dekh ke blank form dikhayega.
  res.status(200).json(new ApiResponse(200, 'Resume fetched', resume ?? null));
});

// PUT /resume/me — create ya update (upsert)
export const upsertMyResume = asyncHandler(async (req: Request, res: Response) => {
  const parsed = resumeSchema.safeParse(req.body);
  if (!parsed.success) {
    throw ApiError.badRequest('Invalid resume data', parsed.error.flatten().fieldErrors);
  }
  const resume = await saveResume(req.user!.id, parsed.data);
  await refreshTrustScore(req.user!.id);
  res.status(200).json(new ApiResponse(200, 'Resume saved', resume));
});

// DELETE /resume/me
export const removeMyResume = asyncHandler(async (req: Request, res: Response) => {
  const resume = await deleteResume(req.user!.id);
  if (!resume) throw ApiError.notFound('No resume found to delete');
  await refreshTrustScore(req.user!.id); 
  res.status(200).json(new ApiResponse(200, 'Resume deleted', null));
});