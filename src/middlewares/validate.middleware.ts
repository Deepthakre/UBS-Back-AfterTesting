import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodTypeAny } from 'zod';
import { ApiError } from '../utils/ApiError';

/**
 * Validates req.body / req.query / req.params against a Zod schema shaped
 * like `{ body?, query?, params? }`. Accepts both plain ZodObject schemas
 * and refined (`.refine(...)`) schemas — anything satisfying ZodTypeAny —
 * since some validators (e.g. business review approve/reject) need
 * cross-field refinement at the top level. On failure, forwards a 400
 * ApiError with a field-level error breakdown. On success, replaces
 * req.body with the parsed (and coerced/trimmed) data.
 */
export const validate =
  (schema: ZodTypeAny) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      });

      if (parsed.body) req.body = parsed.body;
      if (parsed.query) req.query = parsed.query;
      if (parsed.params) req.params = parsed.params;

      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const errors = err.errors.map((e) => ({
          field: e.path.filter((p) => p !== 'body' && p !== 'query' && p !== 'params').join('.'),
          message: e.message,
        }));
        return next(ApiError.badRequest('Validation failed', errors));
      }
      next(err);
    }
  };