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

    if (user?.disabledAt) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Account is disabled',
        API_ERROR_CODES.ACCOUNT_DISABLED,
      );
    }

    // Reject a stateless access token minted before the user's sessions were
    // invalidated (logout-all, password change/reset), so "log out everywhere"
    // takes effect at once instead of leaving tokens alive for up to 15 min (M7).
    // iat is whole seconds, so compare at second granularity: a token minted in
    // the same second as the bump (e.g. a freshly re-issued session) survives.
    if (user?.sessionsValidFrom && typeof payload.iat === 'number') {
      const validFromSeconds = Math.floor(user.sessionsValidFrom.getTime() / 1000);
      if (payload.iat < validFromSeconds) {
        throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid or expired access token');
      }
    }

    return next();
  } catch (err) {
    return next(err);
  }
};

export const requireAuth = authMiddleware;
export default authMiddleware;
