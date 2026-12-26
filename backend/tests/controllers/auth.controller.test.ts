import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HTTP_STATUS } from '../../src/constants/index.js';
import ApiError from '../../src/utils/ApiError.js';

const registerUser = vi.fn();
const issueTokens = vi.fn();
const validateCredentials = vi.fn();
const rotateRefreshToken = vi.fn();
const revokeRefreshToken = vi.fn();
const revokeAllSessions = vi.fn();
const getUserById = vi.fn();
const verifyEmail = vi.fn();
const resendVerificationEmail = vi.fn();
const requestPasswordReset = vi.fn();
const resetPassword = vi.fn();
const changePassword = vi.fn();
const sendVerificationEmail = vi.fn();

vi.mock('../../src/services/auth.service.js', () => ({
  registerUser,
  issueTokens,
  validateCredentials,
  rotateRefreshToken,
  revokeRefreshToken,
  revokeAllSessions,
  getUserById,
  verifyEmail,
  resendVerificationEmail,
  requestPasswordReset,
  resetPassword,
  changePassword,
}));

vi.mock('../../src/services/email.service.js', () => ({
  sendVerificationEmail,
  sendPasswordResetEmail: vi.fn(),
}));

vi.mock('../../src/utils/cookies.js', () => ({
  setAuthCookies: vi.fn(),
  clearAuthCookies: vi.fn(),
  parseDurationToMs: vi.fn(() => 1000),
}));

const {
  register,
  login,
  refresh,
  logout,
  logoutAll,
  verifyEmail: verifyEmailController,
  resendVerification,
  forgotPassword,
  resetPassword: resetPasswordController,
  changePassword: changePasswordController,
} = await import('../../src/controllers/auth.controller.js');

const { setAuthCookies, clearAuthCookies } = await import('../../src/utils/cookies.js');

function mockRes() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
}

const safeUser = {
  id: 'user-1',
  name: 'Ada',
  email: 'ada@example.com',
  role: 'user',
  emailVerifiedAt: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  termsAcceptedAt: new Date('2026-01-01T00:00:00.000Z'),
  termsVersion: '2026-11-01',
};

describe('auth.controller (EP-06–EP-10 + register verification)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    issueTokens.mockResolvedValue({ accessToken: 'a', refreshToken: 'r' });
  });

  it('register sends verification email and returns 201 User registered', async () => {
    registerUser.mockResolvedValue({
      user: { ...safeUser, passwordHash: 'secret' },
      verificationToken: 'raw-token',
    });
    sendVerificationEmail.mockResolvedValue(undefined);

    const req = { body: { name: 'Ada', email: 'ada@example.com', password: 'password1', acceptTerms: true } };
    const res = mockRes();
    const next = vi.fn();

    await register(req as never, res as never, next);

    expect(registerUser).toHaveBeenCalledWith('Ada', 'ada@example.com', 'password1', true);
    expect(sendVerificationEmail).toHaveBeenCalledWith('ada@example.com', 'raw-token');
    expect(setAuthCookies).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.CREATED);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'User registered',
        data: {
          user: expect.objectContaining({
            id: 'user-1',
            name: 'Ada',
            email: 'ada@example.com',
            termsAcceptedAt: '2026-01-01T00:00:00.000Z',
            termsVersion: '2026-11-01',
          }),
        },
      }),
    );
    expect(res.json.mock.calls[0][0].data.user).not.toHaveProperty('passwordHash');
    expect(next).not.toHaveBeenCalled();
  });

  it('register still returns 201 when verification email fails', async () => {
    registerUser.mockResolvedValue({ user: safeUser, verificationToken: 'raw-token' });
    sendVerificationEmail.mockRejectedValue(new Error('smtp down'));

    const req = { body: { name: 'Ada', email: 'ada@example.com', password: 'password1', acceptTerms: true } };
    const res = mockRes();
    const next = vi.fn();

    await register(req as never, res as never, next);

    expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.CREATED);
    expect(next).not.toHaveBeenCalled();
  });

  it('verifyEmail returns Email verified with timestamp', async () => {
    const verifiedAt = new Date('2026-02-01T00:00:00.000Z');
    verifyEmail.mockResolvedValue({ emailVerifiedAt: verifiedAt, alreadyVerified: false });

    const req = { body: { token: 'tok' } };
    const res = mockRes();
    const next = vi.fn();

    await verifyEmailController(req as never, res as never, next);

    expect(verifyEmail).toHaveBeenCalledWith('tok');
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Email verified',
        data: { emailVerifiedAt: verifiedAt.toISOString() },
      }),
    );
  });

  it('verifyEmail soft-success uses already verified message', async () => {
    const verifiedAt = new Date('2026-02-01T00:00:00.000Z');
    verifyEmail.mockResolvedValue({ emailVerifiedAt: verifiedAt, alreadyVerified: true });

    const req = { body: { token: 'tok' } };
    const res = mockRes();
    const next = vi.fn();

    await verifyEmailController(req as never, res as never, next);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Email already verified' }),
    );
  });

  it('verifyEmail forwards 410 from the service to next', async () => {
    const err = new ApiError(HTTP_STATUS.GONE, 'This verification link has expired');
    verifyEmail.mockRejectedValue(err);

    const req = { body: { token: 'tok' } };
    const res = mockRes();
    const next = vi.fn();

    await verifyEmailController(req as never, res as never, next);

    expect(next).toHaveBeenCalledWith(err);
  });

  it('resendVerification and forgotPassword return fixed non-enumerating messages', async () => {
    resendVerificationEmail.mockResolvedValue(undefined);
    requestPasswordReset.mockResolvedValue(undefined);

    const resendRes = mockRes();
    await resendVerification(
      { body: { email: 'a@example.com' } } as never,
      resendRes as never,
      vi.fn(),
    );
    expect(resendRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message:
          'If an unverified account exists for this email, a new verification link has been sent',
        data: null,
      }),
    );

    const forgotRes = mockRes();
    await forgotPassword(
      { body: { email: 'a@example.com' } } as never,
      forgotRes as never,
      vi.fn(),
    );
    expect(forgotRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'If an account exists for this email, a reset link has been sent',
        data: null,
      }),
    );
  });

  it('resetPassword returns Password reset', async () => {
    resetPassword.mockResolvedValue(undefined);

    const req = { body: { token: 'tok', newPassword: 'password1' } };
    const res = mockRes();
    const next = vi.fn();

    await resetPasswordController(req as never, res as never, next);

    expect(resetPassword).toHaveBeenCalledWith('tok', 'password1');
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Password reset', data: null }),
    );
  });

  it('changePassword uses req.user.id and ignores body userId', async () => {
    changePassword.mockResolvedValue(undefined);
    getUserById.mockResolvedValue(safeUser);

    const req = {
      user: { id: 'user-1', role: 'user' },
      body: {
        currentPassword: 'oldpass12',
        newPassword: 'newpass12',
        userId: 'attacker',
      },
    };
    const res = mockRes();
    const next = vi.fn();

    await changePasswordController(req as never, res as never, next);

    expect(changePassword).toHaveBeenCalledWith('user-1', 'oldpass12', 'newpass12');
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Password changed', data: null }),
    );
  });

  it('changePassword re-issues the current session so the active device stays signed in (M6)', async () => {
    changePassword.mockResolvedValue(undefined);
    getUserById.mockResolvedValue(safeUser);

    const req = {
      user: { id: 'user-1', role: 'user' },
      body: { currentPassword: 'oldpass12', newPassword: 'newpass12' },
    };
    const res = mockRes();
    const next = vi.fn();

    await changePasswordController(req as never, res as never, next);

    // After revoking all sessions, the controller mints a fresh session for this device.
    expect(getUserById).toHaveBeenCalledWith('user-1');
    expect(issueTokens).toHaveBeenCalledWith(safeUser);
    expect(setAuthCookies).toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it('changePassword forwards wrong-current-password 400 to next', async () => {
    const err = new ApiError(HTTP_STATUS.BAD_REQUEST, 'Current password is incorrect');
    changePassword.mockRejectedValue(err);

    const req = {
      user: { id: 'user-1', role: 'user' },
      body: { currentPassword: 'wrong', newPassword: 'newpass12' },
    };
    const res = mockRes();
    const next = vi.fn();

    await changePasswordController(req as never, res as never, next);

    expect(next).toHaveBeenCalledWith(err);
    expect(clearAuthCookies).not.toHaveBeenCalled();
  });

  it('login passes 403 ACCOUNT_DISABLED to next and starts no session (EP-02)', async () => {
    const error = new ApiError(HTTP_STATUS.FORBIDDEN, 'Account is disabled', 'ACCOUNT_DISABLED');
    validateCredentials.mockRejectedValue(error);
    const res = mockRes();
    const next = vi.fn();

    await login(
      { body: { email: 'ada@example.com', password: 'password1' } } as never,
      res as never,
      next,
    );

    expect(next).toHaveBeenCalledWith(error);
    expect(issueTokens).not.toHaveBeenCalled();
    expect(setAuthCookies).not.toHaveBeenCalled();
  });

  it('has no guest handlers left (TC-01, TC-02, FR-54)', async () => {
    const controller = await import('../../src/controllers/auth.controller.js');
    expect(Object.keys(controller).filter((name) => /guest/i.test(name))).toEqual([]);
  });

  it('login validates credentials, sets cookies and returns 200 with user', async () => {
    validateCredentials.mockResolvedValue({ ...safeUser, passwordHash: 'secret' });

    const req = { body: { email: 'ada@example.com', password: 'password1' } };
    const res = mockRes();
    const next = vi.fn();

    await login(req as never, res as never, next);

    expect(validateCredentials).toHaveBeenCalledWith('ada@example.com', 'password1');
    expect(issueTokens).toHaveBeenCalled();
    expect(setAuthCookies).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.OK);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Logged in',
        data: {
          user: expect.objectContaining({
            id: 'user-1',
            email: 'ada@example.com',
          }),
        },
      }),
    );
    expect(res.json.mock.calls[0][0].data.user).not.toHaveProperty('passwordHash');
    expect(next).not.toHaveBeenCalled();
  });

  it('refresh rotates token, sets cookies and returns Session refreshed', async () => {
    rotateRefreshToken.mockResolvedValue({ accessToken: 'new-a', refreshToken: 'new-r' });

    const req = { cookies: { refreshToken: 'valid-refresh-token' } };
    const res = mockRes();
    const next = vi.fn();

    await refresh(req as never, res as never, next);

    expect(rotateRefreshToken).toHaveBeenCalledWith('valid-refresh-token');
    expect(setAuthCookies).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.OK);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 200,
        success: true,
        message: 'Session refreshed',
        data: null,
      }),
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('refresh forwards 401 when refresh cookie is missing', async () => {
    const req = { cookies: {} };
    const res = mockRes();
    const next = vi.fn();

    await refresh(req as never, res as never, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.UNAUTHORIZED,
        message: 'Invalid or expired session',
      }),
    );
    expect(setAuthCookies).not.toHaveBeenCalled();
  });

  it('logout revokes refresh token, clears auth cookies and returns Logged out', async () => {
    revokeRefreshToken.mockResolvedValue(undefined);

    const req = { cookies: { refreshToken: 'current-r' } };
    const res = mockRes();
    const next = vi.fn();

    await logout(req as never, res as never, next);

    expect(revokeRefreshToken).toHaveBeenCalledWith('current-r');
    expect(clearAuthCookies).toHaveBeenCalledWith(res);
    expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.OK);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 200,
        success: true,
        message: 'Logged out',
        data: null,
      }),
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('logoutAll revokes all sessions for req.user.id and clears cookies', async () => {
    revokeAllSessions.mockResolvedValue(undefined);

    const req = { user: { id: 'user-1', role: 'user' } };
    const res = mockRes();
    const next = vi.fn();

    await logoutAll(req as never, res as never, next);

    expect(revokeAllSessions).toHaveBeenCalledWith('user-1');
    expect(clearAuthCookies).toHaveBeenCalledWith(res);
    expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.OK);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 200,
        success: true,
        message: 'Logged out of all devices',
        data: null,
      }),
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('logoutAll forwards 401 when req.user is missing', async () => {
    const req = {};
    const res = mockRes();
    const next = vi.fn();

    await logoutAll(req as never, res as never, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HTTP_STATUS.UNAUTHORIZED,
        message: 'Not authenticated',
      }),
    );
    expect(revokeAllSessions).not.toHaveBeenCalled();
    expect(clearAuthCookies).not.toHaveBeenCalled();
  });
});
