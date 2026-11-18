import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types/index.js';
import { verifyAccessToken, AccessTokenPayload } from '../utils/jwt.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/index.js';
import { prisma } from '../config/db.js';

export const authMiddleware = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  let payload: AccessTokenPayload;
  try {
    // Access token lives in an httpOnly cookie — never read from a header
    // here, since the frontend never has JS-level access to it either.
    const token = req.cookies?.accessToken as string | undefined;

    if (!token) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid or expired access token');
    }

    payload = verifyAccessToken(token);
    req.user = payload;
  } catch {
    return next(new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid or expired access token'));
  }

  try {
    // A disabled user must lose access immediately, including an existing access token (TC-167, FR-78)
    const user = await prisma.user.findUnique({
      where: { id: payload.id },
    });

    if ((user as { disabledAt?: Date | null })?.disabledAt) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Account is disabled',
        API_ERROR_CODES.ACCOUNT_DISABLED,
      );
    }

    return next();
  } catch (err) {
    return next(err);
  }
};

export const requireAuth = authMiddleware;
export default authMiddleware;
