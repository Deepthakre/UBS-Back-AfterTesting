import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';
import { logger } from '../config/logger';
import { env } from '../config/env';

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

/**
 * Single centralized error handler. Every thrown/forwarded error in the
 * app (via asyncHandler or next(err)) ends up here. Normalizes both our
 * own ApiError instances and unexpected errors (Mongoose, JWT, etc.)
 * into a consistent JSON response shape.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  let statusCode = 500;
  let message = 'Internal Server Error';
  let errors: unknown;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
  } else if (err instanceof Error) {
    message = err.message;

    // Mongoose duplicate key error
    if ((err as any).code === 11000) {
      statusCode = 409;
      const field = Object.keys((err as any).keyPattern ?? {})[0] ?? 'field';
      message = `An account with this ${field} already exists`;
    }

    // Mongoose validation error
    if (err.name === 'ValidationError') {
      statusCode = 400;
      errors = Object.values((err as any).errors ?? {}).map((e: any) => e.message);
    }

    // Mongoose invalid ObjectId cast
    if (err.name === 'CastError') {
      statusCode = 400;
      message = 'Invalid identifier supplied';
    }
  }

  if (statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl} -> ${message}`, err);
  } else {
    logger.warn(`${req.method} ${req.originalUrl} -> ${statusCode} ${message}`);
  }

  res.status(statusCode).json({
    success: false,
    message,
    errors,
    ...(env.NODE_ENV === 'development' && err instanceof Error ? { stack: err.stack } : {}),
  });
};
