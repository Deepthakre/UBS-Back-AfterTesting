import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';
import { verifyAccessToken } from '../services/token.service';
import { UserModel } from '../models/user.model';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * Requires a valid `Authorization: Bearer <accessToken>` header.
 * Verifies the JWT, re-checks the user's current status in the DB
 * (so a suspended user is blocked immediately, even with a still-valid
 * token), and attaches a minimal `req.user` payload for downstream use.
 */
export const requireAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw ApiError.unauthorized('Authentication token missing');
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);

    const user = await UserModel.findById(decoded.sub).select(
      '_id phone role status isPhoneVerified'
    );

    if (!user) {
      throw ApiError.unauthorized('User no longer exists');
    }

    if (user.status === 'suspended') {
      throw ApiError.forbidden('Your account has been suspended');
    }

    if (!user.isPhoneVerified) {
      throw ApiError.forbidden('Please verify your phone number to continue');
    }

    req.user = {
      id: String(user._id),
      phone: user.phone,
      role: user.role,
    };

    next();
  }
);
