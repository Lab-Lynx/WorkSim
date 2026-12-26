import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types/index.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/index.js';
import { prisma } from '../config/db.js';

/**
 * Doc 14 §14.6 — "Admin" access level gate.
 * Requires the authenticated user to have role "admin" and not be disabled (disabledAt is null).
 * Read from the database on every request (TC-74, FR-75).
 * Non-admins receive 403 with code ADMIN_ONLY.
 * Disabled admins receive 403 with code ACCOUNT_DISABLED.
 */
export const requireAdmin = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
) => {
  try {
    if (!req.user?.id) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Authentication required');
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
    });

    if (!user) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Admin access required',
        API_ERROR_CODES.ADMIN_ONLY,
      );
    }

    if ((user as { disabledAt?: Date | null }).disabledAt) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Account is disabled',
        API_ERROR_CODES.ACCOUNT_DISABLED,
      );
    }

    if (user.role !== 'admin') {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Admin access required',
        API_ERROR_CODES.ADMIN_ONLY,
      );
    }

    return next();
  } catch (err) {
    return next(err);
  }
};

export default requireAdmin;
