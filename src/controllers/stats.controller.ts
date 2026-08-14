import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiResponse } from '../utils/ApiResponse';
import { getKalyanStats } from '../services/stats.service';

export const getKalyanHubStats = asyncHandler(async (_req: Request, res: Response) => {
  const stats = await getKalyanStats();
  res.status(200).json(new ApiResponse(200, 'Kalyan stats fetched', stats));
});