import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { getDigitalIdCard, verifyByUbsId } from '../services/digitalId.service';

// GET /digital-id/me — the logged-in user's own card
export const getMyDigitalId = asyncHandler(async (req: Request, res: Response) => {
  const card = await getDigitalIdCard(req.user!.id);
  res.status(200).json(new ApiResponse(200, 'Digital ID fetched', card));
});

// GET /digital-id/verify/:ubsId — scan result lookup
export const scanVerify = asyncHandler(async (req: Request, res: Response) => {
  const { ubsId } = req.params;
  const profile = await verifyByUbsId(ubsId);
  if (!profile) throw ApiError.notFound('No user found with this ubs ID');
  res.status(200).json(new ApiResponse(200, 'Verified', profile));
});