import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types/index.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/index.js';
import { prisma } from '../config/db.js';

/**
 * Doc 14 §14.6 — "+ Verified" access level gate.
 * Requires the authenticated user's email to be verified (emailVerifiedAt is set).
 * Unverified users receive 403 with machine-readable code EMAIL_NOT_VERIFIED.
 */
export const requireVerifiedEmail = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
) => {
  try {
    if (!req.user?.id) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Authentication required');
    }

    let verifiedAt = req.user.emailVerifiedAt;

    if (verifiedAt === undefined) {
      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: { emailVerifiedAt: true },
      });

      verifiedAt = user?.emailVerifiedAt ?? null;
      req.user.emailVerifiedAt = verifiedAt;
    }

    if (!verifiedAt) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Email verification required',
        API_ERROR_CODES.EMAIL_NOT_VERIFIED,
      );
    }

    return next();
  } catch (err) {
    return next(err);
  }
};

export default requireVerifiedEmail;
