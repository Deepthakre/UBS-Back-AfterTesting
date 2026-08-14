import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiResponse } from '../utils/ApiResponse';
import { findUserById ,getLiveTrustScore, calculateResumeCompletion } from '../services/user.service';
import { getResumeByUser } from '../services/resume.service';
import { getPlatformStats } from '../services/stats.service'; 
import { ApiError } from '../utils/ApiError';
import { UserModel } from '../models/user.model';
import { JobModel } from '../models/job.model';
import { BusinessModel } from '../models/business.model';
/**
 * GET /home
 * Protected by `requireAuth` — only successfully-registered & phone-verified
 * users (any role) can reach this. This is the backend equivalent of the
 * frontend's `(tabs)/home` screen that should be gated behind login.
 */
export const getHomeDashboard = asyncHandler(async (req: Request, res: Response) => {
  const user = await findUserById(req.user!.id);
  if (!user) throw ApiError.notFound('User not found');

  const resume = await getResumeByUser(req.user!.id);
  const resumeCompletionPct = calculateResumeCompletion(resume);
  const trustScore = await getLiveTrustScore(req.user!.id, user.profileCompletionPct);
  const platformStats = await getPlatformStats();

  res.status(200).json(
    new ApiResponse(200, `Welcome back, ${user.name}`, {
      greeting: `Welcome back, ${user.name}`,
      role: user.role,
      profileCompletionPct: user.profileCompletionPct,
      resumeCompletionPct,
      trustScore,
      platformStats,
      isOnboarded: user.isOnboarded,
    })
  );
});

/**
 * GET /home/admin
 * Example admin-only endpoint, gated by `authorize('admin')` in addition
 * to `requireAuth`, to demonstrate role-based access control.
 */
export const getAdminOverview = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(
    new ApiResponse(200, 'Admin overview', {
      message: 'You are viewing this because your account role is admin.',
    })
  );
});

// GET /home/admin/stats
export const getAdminStats = asyncHandler(async (req: Request, res: Response) => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [totalUsers, activeToday, activeJobs, businesses] = await Promise.all([
    UserModel.countDocuments({}),
    UserModel.countDocuments({ lastActiveAt: { $gte: startOfToday } }),
    JobModel.countDocuments({ isActive: true }),
    BusinessModel.countDocuments({ status: 'approved' }),
  ]);

  res.status(200).json(
    new ApiResponse(200, 'Admin stats fetched', {
      totalUsers,
      activeToday,
      activeJobs,
      businesses,
    })
  );
});
