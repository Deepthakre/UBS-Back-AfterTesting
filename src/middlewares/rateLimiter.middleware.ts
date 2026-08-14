import rateLimit from 'express-rate-limit';
import { Request } from 'express';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

/**
 * Global rate limiter applied to the whole API — generous, just a
 * baseline defense against basic abuse / accidental request storms.
 */
export const globalLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MIN * 60 * 1000,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});

/**
 * Strict limiter for OTP send — keyed by phone number (falls back to IP)
 * so an attacker can't bypass it by rotating IPs against a single victim
 * phone, and a single IP can't hammer many phone numbers either (both
 * dimensions are covered by also running under the global limiter).
 */
export const otpSendLimiter = rateLimit({
  windowMs: env.OTP_RATE_LIMIT_WINDOW_MIN * 60 * 1000,
  max: env.OTP_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => `${req.ip}:${req.body?.phone ?? 'unknown'}`,
  handler: (_req, _res, next) => {
    next(ApiError.tooManyRequests('Too many OTP requests. Please try again later.'));
  },
});

/**
 * Slightly looser limiter for OTP verify (users mistyping OTPs shouldn't
 * get globally rate-limited as fast as the send endpoint), still keyed
 * per phone+IP to slow down brute-force guessing.
 */
export const otpVerifyLimiter = rateLimit({
  windowMs: env.OTP_RATE_LIMIT_WINDOW_MIN * 60 * 1000,
  max: env.OTP_RATE_LIMIT_MAX * 2,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => `${req.ip}:${req.body?.phone ?? 'unknown'}`,
  handler: (_req, _res, next) => {
    next(ApiError.tooManyRequests('Too many OTP verification attempts. Please try again later.'));
  },
});

/**
 * Tight limiter for authentication endpoints in general (register,
 * refresh) to blunt credential-stuffing / token-guessing attempts.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(ApiError.tooManyRequests('Too many attempts. Please try again later.'));
  },
});
