import { Request, Response, NextFunction } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import ApiError from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/index.js';
import { env } from '../config/env.js';

/**
 * Constant-time comparison between two strings by comparing their SHA-256 digests.
 */
function safeCompare(a: string, b: string): boolean {
  const hashA = createHash('sha256').update(a).digest();
  const hashB = createHash('sha256').update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

/**
 * Doc 14 §14.6 — "Job" access level gate (TC-65, EP-56, EP-58).
 * Requires the `x-job-secret` header to match JOB_SECRET using constant-time comparison.
 * Rejects with 401 Unauthorized if missing, empty, mismatched, or if JOB_SECRET is unset.
 * No session auth is required on job routes.
 */
export const requireJobSecret = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    const configuredSecret = env.JOB_SECRET;
    if (!configuredSecret) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid or missing job secret');
    }

    const rawHeader = req.headers['x-job-secret'];
    const secretHeader = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

    if (!secretHeader || typeof secretHeader !== 'string') {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid or missing job secret');
    }

    if (!safeCompare(secretHeader, configuredSecret)) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid or missing job secret');
    }

    return next();
  } catch (err) {
    return next(err);
  }
};

export default requireJobSecret;
