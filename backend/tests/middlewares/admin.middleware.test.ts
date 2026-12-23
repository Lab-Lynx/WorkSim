import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HTTP_STATUS } from '../../src/constants/index.js';
import { API_ERROR_CODES } from '../../src/utils/ApiError.js';

const userFindUnique = vi.fn();

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    user: { findUnique: userFindUnique },
  },
}));

const { requireAdmin } = await import('../../src/middlewares/admin.middleware.js');

function mockRes() {
  return { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
}

describe('admin.middleware (TC-73, TC-74, FR-75)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects with 401 when req.user is missing (anonymous)', async () => {
    const req = {};
    const res = mockRes();
    const next = vi.fn();

    await requireAdmin(req as never, res as never, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.UNAUTHORIZED,
      }),
    );
  });

  it('rejects with 403 and ADMIN_ONLY when user does not exist in DB', async () => {
    userFindUnique.mockResolvedValueOnce(null);

    const req = { user: { id: 'u-missing', role: 'admin' } };
    const res = mockRes();
    const next = vi.fn();

    await requireAdmin(req as never, res as never, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.FORBIDDEN,
        code: API_ERROR_CODES.ADMIN_ONLY,
      }),
    );
  });

  it('TC-73: rejects with 403 and ADMIN_ONLY for a non-admin user (role = "user")', async () => {
    userFindUnique.mockResolvedValueOnce({
      id: 'u-normal',
      role: 'user',
      disabledAt: null,
    });

    const req = { user: { id: 'u-normal', role: 'user' } };
    const res = mockRes();
    const next = vi.fn();

    await requireAdmin(req as never, res as never, next);

    expect(userFindUnique).toHaveBeenCalledWith({
      where: { id: 'u-normal' },
    });
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.FORBIDDEN,
        code: API_ERROR_CODES.ADMIN_ONLY,
      }),
    );
  });

  it('TC-74: rejects with 403 and ADMIN_ONLY when token claims admin but DB role was revoked to user', async () => {
    userFindUnique.mockResolvedValueOnce({
      id: 'u-demoted',
      role: 'user',
      disabledAt: null,
    });

    // JWT token claims role is 'admin', but DB says 'user'
    const req = { user: { id: 'u-demoted', role: 'admin' } };
    const res = mockRes();
    const next = vi.fn();

    await requireAdmin(req as never, res as never, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.FORBIDDEN,
        code: API_ERROR_CODES.ADMIN_ONLY,
      }),
    );
  });

  it('TC-73 & FR-78: rejects with 403 and ACCOUNT_DISABLED for a disabled admin (disabledAt is set)', async () => {
    userFindUnique.mockResolvedValueOnce({
      id: 'u-disabled-admin',
      role: 'admin',
      disabledAt: new Date('2026-03-01T00:00:00.000Z'),
    });

    const req = { user: { id: 'u-disabled-admin', role: 'admin' } };
    const res = mockRes();
    const next = vi.fn();

    await requireAdmin(req as never, res as never, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.FORBIDDEN,
        code: API_ERROR_CODES.ACCOUNT_DISABLED,
      }),
    );
  });

  it('TC-73: calls next() without error for an active admin (role = "admin" and not disabled)', async () => {
    userFindUnique.mockResolvedValueOnce({
      id: 'u-active-admin',
      role: 'admin',
      disabledAt: null,
    });

    const req = { user: { id: 'u-active-admin', role: 'admin' } };
    const res = mockRes();
    const next = vi.fn();

    await requireAdmin(req as never, res as never, next);

    expect(next).toHaveBeenCalledWith();
  });
});
