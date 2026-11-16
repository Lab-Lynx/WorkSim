import type { Request } from 'express';
import rateLimit from 'express-rate-limit';
import { ErrorResponse } from '../utils/ApiResponse.js';
import { HTTP_STATUS } from '../constants/index.js';
import { env } from '../config/env.js';
import { API_ERROR_CODES } from '../utils/ApiError.js';
import type { AuthRequest } from '../types/index.js';

export const defaultLimiter = rateLimit({
  windowMs: env.DEFAULT_RATE_LIMIT_WINDOW_MS,
  max: env.DEFAULT_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  // Return the standard error response when a limit is hit
  handler: (req, res) => {
    return res
      .status(HTTP_STATUS.TOO_MANY_REQUESTS)
      .json(
        new ErrorResponse(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'Too many requests, please try again later.',
          []
        )
      );
  },
});

export const authLimiter = rateLimit({
  windowMs: env.DEFAULT_RATE_LIMIT_WINDOW_MS,
  max: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return res
      .status(HTTP_STATUS.TOO_MANY_REQUESTS)
      .json(
        new ErrorResponse(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'Too many login attempts, please try again later.',
          []
        )
      );
  },
});

const costLimiter = (max: number, windowMs: number, message: string) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) =>
      res
        .status(HTTP_STATUS.TOO_MANY_REQUESTS)
        .json(new ErrorResponse(HTTP_STATUS.TOO_MANY_REQUESTS, message, [])),
  });

// These limits are deliberately server-side and protect provider/AI spend.
export const registrationLimiter = costLimiter(
  env.REGISTRATION_RATE_LIMIT_MAX,
  env.REGISTRATION_RATE_LIMIT_WINDOW_MS,
  'Too many registration attempts, please try again later.',
);
export const ticketAssignmentLimiter = costLimiter(
  env.COST_RATE_LIMIT_MAX,
  env.COST_RATE_LIMIT_WINDOW_MS,
  'Too many ticket assignment attempts, please try again later.',
);
export const submissionLimiter = costLimiter(
  env.COST_RATE_LIMIT_MAX,
  env.COST_RATE_LIMIT_WINDOW_MS,
  'Too many submission attempts, please try again later.',
);
export const mentorRequestLimiter = costLimiter(
  env.MENTOR_RATE_LIMIT_MAX,
  env.COST_RATE_LIMIT_WINDOW_MS,
  'Too many mentor requests, please try again later.',
);

/**
 * Helper to extract user ID for user-keyed rate limiters (Doc 14 §14.6).
 */
const userKeyGenerator = (req: Request): string => {
  const authReq = req as AuthRequest;
  return authReq.user?.id ?? req.ip ?? 'unknown';
};

/**
 * Product-Phase Rate Limiters (Doc 14 §14.6)
 */

// Payment verify: 30 per hour per IP
export const paymentVerifyLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    res
      .status(HTTP_STATUS.TOO_MANY_REQUESTS)
      .json(
        new ErrorResponse(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'Too many verification attempts, please try again later.',
          [],
          API_ERROR_CODES.TOO_MANY_ATTEMPTS,
        ),
      ),
});
export const paymentVerifyIpLimiter = paymentVerifyLimiter;

// Intent create: 10 per hour per user
export const intentCreateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userKeyGenerator,
  validate: { keyGeneratorIpFallback: false, xForwardedForHeader: false },
  handler: (_req, res) =>
    res
      .status(HTTP_STATUS.TOO_MANY_REQUESTS)
      .json(
        new ErrorResponse(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'Too many payment intent creation attempts, please try again later.',
          [],
          API_ERROR_CODES.TOO_MANY_ATTEMPTS,
        ),
      ),
});

// Admin routes: 120 per minute per admin
export const adminLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userKeyGenerator,
  validate: { keyGeneratorIpFallback: false, xForwardedForHeader: false },
  handler: (_req, res) =>
    res
      .status(HTTP_STATUS.TOO_MANY_REQUESTS)
      .json(
        new ErrorResponse(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'Too many admin requests, please try again later.',
          [],
          API_ERROR_CODES.TOO_MANY_ATTEMPTS,
        ),
      ),
});

// Public certificate: 60 per minute per IP
export const publicCertLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    res
      .status(HTTP_STATUS.TOO_MANY_REQUESTS)
      .json(
        new ErrorResponse(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'Too many certificate lookup requests, please try again later.',
          [],
          API_ERROR_CODES.TOO_MANY_ATTEMPTS,
        ),
      ),
});
export const certificateLimiter = publicCertLimiter;

// Feedback: 10 per hour per user
export const feedbackLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userKeyGenerator,
  validate: { keyGeneratorIpFallback: false, xForwardedForHeader: false },
  handler: (_req, res) =>
    res
      .status(HTTP_STATUS.TOO_MANY_REQUESTS)
      .json(
        new ErrorResponse(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'Too many feedback submissions, please try again later.',
          [],
          API_ERROR_CODES.TOO_MANY_ATTEMPTS,
        ),
      ),
});
