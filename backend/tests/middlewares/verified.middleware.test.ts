import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HTTP_STATUS } from '../../src/constants/index.js';
import { API_ERROR_CODES } from '../../src/utils/ApiError.js';

const userFindUnique = vi.fn();

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    user: { findUnique: userFindUnique },
  },
}));

const { requireVerifiedEmail } = await import('../../src/middlewares/verified.middleware.js');

function mockRes() {
  return { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
}

describe('verified.middleware (TC-16–TC-19)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects with 401 when req.user is missing', async () => {
    const req = {};
    const res = mockRes();
    const next = vi.fn();

    await requireVerifiedEmail(req as never, res as never, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.UNAUTHORIZED,
      }),
    );
  });

  it('TC-16 & TC-17: rejects with 403 and EMAIL_NOT_VERIFIED when user has emailVerifiedAt = null in DB', async () => {
    userFindUnique.mockResolvedValueOnce({
      id: 'u-unverified',
      emailVerifiedAt: null,
    });

    const req = { user: { id: 'u-unverified', role: 'user' } };
    const res = mockRes();
    const next = vi.fn();

    await requireVerifiedEmail(req as never, res as never, next);

    expect(userFindUnique).toHaveBeenCalledWith({
      where: { id: 'u-unverified' },
      select: { emailVerifiedAt: true },
    });
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.FORBIDDEN,
        code: API_ERROR_CODES.EMAIL_NOT_VERIFIED,
      }),
    );
  });

  it('rejects with 403 and EMAIL_NOT_VERIFIED when user does not exist in DB', async () => {
    userFindUnique.mockResolvedValueOnce(null);

    const req = { user: { id: 'u-missing', role: 'user' } };
    const res = mockRes();
    const next = vi.fn();

    await requireVerifiedEmail(req as never, res as never, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.FORBIDDEN,
        code: API_ERROR_CODES.EMAIL_NOT_VERIFIED,
      }),
    );
  });

  it('TC-19: calls next() without error when user has valid emailVerifiedAt in DB', async () => {
    const verifiedDate = new Date('2026-01-01T00:00:00.000Z');
    userFindUnique.mockResolvedValueOnce({
      id: 'u-verified',
      emailVerifiedAt: verifiedDate,
    });

    const req = { user: { id: 'u-verified', role: 'user' } };
    const res = mockRes();
    const next = vi.fn();

    await requireVerifiedEmail(req as never, res as never, next);

    expect(next).toHaveBeenCalledWith();
    expect((req.user as any).emailVerifiedAt).toEqual(verifiedDate);
  });

  it('uses emailVerifiedAt on req.user directly if already present without querying DB', async () => {
    const verifiedDate = new Date('2026-02-01T00:00:00.000Z');
    const req = {
      user: {
        id: 'u-preloaded',
        role: 'user',
        emailVerifiedAt: verifiedDate,
      },
    };
    const res = mockRes();
    const next = vi.fn();

    await requireVerifiedEmail(req as never, res as never, next);

    expect(userFindUnique).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith();
  });

  it('rejects immediately if req.user has emailVerifiedAt: null without querying DB', async () => {
    const req = {
      user: {
        id: 'u-preloaded-unverified',
        role: 'user',
        emailVerifiedAt: null,
      },
    };
    const res = mockRes();
    const next = vi.fn();

    await requireVerifiedEmail(req as never, res as never, next);

    expect(userFindUnique).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.FORBIDDEN,
        code: API_ERROR_CODES.EMAIL_NOT_VERIFIED,
      }),
    );
  });
});
