import type { Request } from 'express';
import rateLimit from 'express-rate-limit';
import { ErrorResponse } from '../utils/ApiResponse.js';
import {
  HTTP_STATUS,
  VERIFICATION_EMAIL_WAIT_MS,
  VERIFICATION_EMAILS_PER_DAY,
} from '../constants/index.js';
import { env } from '../config/env.js';
import { API_ERROR_CODES } from '../utils/ApiError.js';
import type { AuthRequest } from '../types/index.js';

/**
 * Behind the Cloudflare -> Render proxy chain, express's computed `req.ip` can
 * collapse to a shared proxy address, so one client's limit would be shared by
 * everyone (H2/L5). Cloudflare sets `CF-Connecting-IP` to the real client
 * address, so prefer it and fall back to `req.ip`.
 */
const clientIpKeyGenerator = (req: Request): string => {
  const cfConnectingIp = req.get('CF-Connecting-IP');
  return cfConnectingIp?.trim() || req.ip || 'unknown';
};

/**
 * Custom key generators resolve the IP (or user id) themselves, so disable
 * express-rate-limit's built-in IP-fallback and X-Forwarded-For validation,
 * matching the user-keyed limiters below.
 */
const customKeyValidate = { keyGeneratorIpFallback: false, xForwardedForHeader: false } as const;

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
  keyGenerator: clientIpKeyGenerator,
  validate: customKeyValidate,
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

/** Counts by the email address in the body, so the answer is the same with or without an account. */
const emailLimiter = (max: number, windowMs: number, message: (seconds: number) => string) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => String(req.body.email).trim().toLowerCase(),
    handler: (req, res) => {
      const { resetTime } = (req as Request & { rateLimit: { resetTime?: Date } }).rateLimit;
      const seconds = Math.max(1, Math.ceil(((resetTime?.getTime() ?? 0) - Date.now()) / 1000));
      return res
        .status(HTTP_STATUS.TOO_MANY_REQUESTS)
        .json(
          new ErrorResponse(
            HTTP_STATUS.TOO_MANY_REQUESTS,
            message(seconds),
            [],
            API_ERROR_CODES.TOO_MANY_ATTEMPTS,
          ),
        );
    },
  });

/** FR-58: one verification email per minute and 5 per day. Use it after the body is validated. */
export const resendVerificationLimiter = [
  emailLimiter(
    1,
    VERIFICATION_EMAIL_WAIT_MS,
    (seconds) => `Please wait ${seconds} seconds before requesting another verification email`,
  ),
  emailLimiter(
    VERIFICATION_EMAILS_PER_DAY,
    24 * 60 * 60 * 1000,
    () => 'Daily verification email limit reached (maximum 5 per day)',
  ),
];

/**
 * Product-Phase Rate Limiters (Doc 14 §14.6)
 */

// Payment verify: 30 per hour per authenticated user (L5). Keying by user id
// rather than IP makes this the real per-user guard against probing references.
export const paymentVerifyLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userKeyGenerator,
  validate: customKeyValidate,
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
  keyGenerator: clientIpKeyGenerator,
  validate: customKeyValidate,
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

// Contact form: 5 per hour per IP. It runs after validation, so a typing mistake costs nothing.
export const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIpKeyGenerator,
  validate: customKeyValidate,
  handler: (_req, res) =>
    res
      .status(HTTP_STATUS.TOO_MANY_REQUESTS)
      .json(
        new ErrorResponse(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'Too many messages. Please try again in one hour.',
          [],
          API_ERROR_CODES.TOO_MANY_ATTEMPTS,
        ),
      ),
});
