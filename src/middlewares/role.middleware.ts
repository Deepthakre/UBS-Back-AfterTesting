import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';
import { Role } from '../models/user.model';

/**
 * Restricts a route to one or more roles. Must be used AFTER `requireAuth`
 * so that `req.user` is already populated.
 *
 * Usage: router.get('/admin/stats', requireAuth, authorize('admin'), ctrl)
 */
export const authorize = (...allowedRoles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission to perform this action'));
    }
    next();
  };
};
