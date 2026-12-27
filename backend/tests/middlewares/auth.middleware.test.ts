import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Response } from 'express';
import type { AuthRequest } from '../../src/types/index.js';
import { HTTP_STATUS } from '../../src/constants/index.js';
import { API_ERROR_CODES } from '../../src/utils/ApiError.js';
import * as jwtUtils from '../../src/utils/jwt.js';

const userFindUnique = vi.fn().mockResolvedValue({ id: 'user-123', disabledAt: null });

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    user: { findUnique: (...args: unknown[]) => userFindUnique(...args) },
  },
}));

const { default: authMiddleware } = await import('../../src/middlewares/auth.middleware.js');

describe('auth.middleware (requireAuth — Doc 8 §8.14, Doc 9 §9.3.5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userFindUnique.mockResolvedValue({ id: 'user-123', disabledAt: null });
  });

  it('passes and attaches user when valid accessToken cookie is provided', async () => {
    const payload = { id: 'user-123', role: 'user' };
    vi.spyOn(jwtUtils, 'verifyAccessToken').mockReturnValue(payload as never);

    const req = { cookies: { accessToken: 'valid-token' } } as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(jwtUtils.verifyAccessToken).toHaveBeenCalledWith('valid-token');
    expect(req.user).toEqual(payload);
    expect(next).toHaveBeenCalledWith();
  });

  it('rejects with 401 when accessToken cookie is missing', async () => {
    const req = { cookies: {} } as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.UNAUTHORIZED,
        message: 'Invalid or expired access token',
      }),
    );
  });

  it('rejects with 401 when token verification throws (expired/tampered)', async () => {
    vi.spyOn(jwtUtils, 'verifyAccessToken').mockImplementation(() => {
      throw new Error('jwt expired');
    });

    const req = { cookies: { accessToken: 'expired-token' } } as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.UNAUTHORIZED,
        message: 'Invalid or expired access token',
      }),
    );
  });

  /**
   * Doc 9 §9.3.5 last row:
   * "requireAuth (existing) — Bearer alone | valid access token only in an Authorization: Bearer header, no cookie | run middleware | 401"
   */
  it('rejects a Bearer-only token with 401 when no cookie is present', async () => {
    const req = {
      headers: {
        authorization: 'Bearer valid.jwt.token',
      },
      cookies: {},
    } as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.UNAUTHORIZED,
        message: 'Invalid or expired access token',
      }),
    );
  });

  it('rejects a Bearer-only token without calling verifyAccessToken (PR steward §9.4 honesty check)', async () => {
    const verifySpy = vi.spyOn(jwtUtils, 'verifyAccessToken');
    verifySpy.mockClear();

    const req = {
      headers: {
        authorization: 'Bearer valid.jwt.token',
      },
      cookies: {},
    } as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(verifySpy).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.UNAUTHORIZED,
        message: 'Invalid or expired access token',
      }),
    );
  });

  it('rejects with 401 when req.cookies is undefined (missing cookie parser)', async () => {
    const req = {} as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.UNAUTHORIZED,
        message: 'Invalid or expired access token',
      }),
    );
  });

  it('uses cookie and ignores Bearer header when both are present', async () => {
    const payload = { id: 'user-cookie-priority', role: 'user' };
    vi.spyOn(jwtUtils, 'verifyAccessToken').mockReturnValue(payload as never);

    const req = {
      headers: { authorization: 'Bearer bearer-token-ignored' },
      cookies: { accessToken: 'valid-cookie-token' },
    } as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(jwtUtils.verifyAccessToken).toHaveBeenCalledWith('valid-cookie-token');
    expect(jwtUtils.verifyAccessToken).not.toHaveBeenCalledWith('bearer-token-ignored');
    expect(req.user).toEqual(payload);
    expect(next).toHaveBeenCalledWith();
  });

  it('TC-167 & FR-78: rejects with 403 and ACCOUNT_DISABLED when authenticated user has disabledAt set', async () => {
    const payload = { id: 'disabled-user', role: 'user' };
    vi.spyOn(jwtUtils, 'verifyAccessToken').mockReturnValue(payload as never);
    userFindUnique.mockResolvedValueOnce({
      id: 'disabled-user',
      disabledAt: new Date('2026-04-01T00:00:00.000Z'),
    });

    const req = { cookies: { accessToken: 'valid-token' } } as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(userFindUnique).toHaveBeenCalledWith({
      where: { id: 'disabled-user' },
    });
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.FORBIDDEN,
        code: API_ERROR_CODES.ACCOUNT_DISABLED,
      }),
    );
  });

  it('TC-167: passes and calls next when user is not disabled (disabledAt is null)', async () => {
    const payload = { id: 'active-user', role: 'user' };
    vi.spyOn(jwtUtils, 'verifyAccessToken').mockReturnValue(payload as never);
    userFindUnique.mockResolvedValueOnce({
      id: 'active-user',
      disabledAt: null,
    });

    const req = { cookies: { accessToken: 'valid-token' } } as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('M7: rejects with 401 an access token minted before sessionsValidFrom', async () => {
    const nowSeconds = Math.floor(Date.now() / 1000);
    // Token was issued a minute before the user invalidated their sessions.
    vi.spyOn(jwtUtils, 'verifyAccessToken').mockReturnValue({
      id: 'user-123',
      role: 'user',
      iat: nowSeconds - 60,
    } as never);
    userFindUnique.mockResolvedValueOnce({
      id: 'user-123',
      disabledAt: null,
      sessionsValidFrom: new Date(nowSeconds * 1000),
    });

    const req = { cookies: { accessToken: 'stale-token' } } as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.UNAUTHORIZED,
        message: 'Invalid or expired access token',
      }),
    );
  });

  it('M7: allows an access token minted at or after sessionsValidFrom', async () => {
    const nowSeconds = Math.floor(Date.now() / 1000);
    vi.spyOn(jwtUtils, 'verifyAccessToken').mockReturnValue({
      id: 'user-123',
      role: 'user',
      iat: nowSeconds,
    } as never);
    // sessionsValidFrom is in the same second as iat; the fresh token survives.
    userFindUnique.mockResolvedValueOnce({
      id: 'user-123',
      disabledAt: null,
      sessionsValidFrom: new Date(nowSeconds * 1000 + 500),
    });

    const req = { cookies: { accessToken: 'fresh-token' } } as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('M7: allows a token when the user has never invalidated sessions (sessionsValidFrom null)', async () => {
    vi.spyOn(jwtUtils, 'verifyAccessToken').mockReturnValue({
      id: 'user-123',
      role: 'user',
      iat: Math.floor(Date.now() / 1000) - 10_000,
    } as never);
    userFindUnique.mockResolvedValueOnce({
      id: 'user-123',
      disabledAt: null,
      sessionsValidFrom: null,
    });

    const req = { cookies: { accessToken: 'ok-token' } } as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('propagates unexpected database errors from findUnique to next(err) so they become 500s', async () => {
    const payload = { id: 'user-db-err', role: 'user' };
    vi.spyOn(jwtUtils, 'verifyAccessToken').mockReturnValue(payload as never);
    const dbError = new Error('SELECT "User"."id" FROM "User" connection lost');
    userFindUnique.mockRejectedValueOnce(dbError);

    const req = { cookies: { accessToken: 'valid-token' } } as unknown as AuthRequest;
    const res = {} as unknown as Response;
    const next = vi.fn();

    await authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledWith(dbError);
  });
});
