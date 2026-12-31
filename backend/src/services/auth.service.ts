import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import {
  HTTP_STATUS,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MIN_MESSAGE,
  VERIFICATION_EMAIL_WAIT_MS,
  VERIFICATION_EMAILS_PER_DAY,
} from '../constants/index.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import { hashToken as hashRefreshToken } from '../utils/hashToken.js';
import { hashToken } from '../lib/crypto/token-hash.js';
import { parseDurationToMs } from '../utils/cookies.js';
import logger from '../utils/logger.js';
import * as emailService from './email.service.js';

/*
 * NOTE ON LAYERING: Prisma is called directly from this service until the
 * team decides on a repo layer (same deliberate open decision as before).
 */

export type SafeUser = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  termsAcceptedAt: Date | null;
  termsVersion: string | null;
};

const accountDisabled = () =>
  new ApiError(HTTP_STATUS.FORBIDDEN, 'Account is disabled', API_ERROR_CODES.ACCOUNT_DISABLED);

const toSafeUser = (user: SafeUser): SafeUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  emailVerifiedAt: user.emailVerifiedAt,
  createdAt: user.createdAt,
  termsAcceptedAt: user.termsAcceptedAt,
  termsVersion: user.termsVersion,
});

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  emailVerifiedAt: true,
  createdAt: true,
  termsAcceptedAt: true,
  termsVersion: true,
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const verificationTokenTtl = () =>
  parseDurationToMs(env.VERIFICATION_TOKEN_EXPIRES_IN ?? '24h');

const passwordResetTokenTtl = () =>
  parseDurationToMs(env.PASSWORD_RESET_TOKEN_EXPIRES_IN ?? '1h');

const createRawToken = () => randomBytes(32).toString('hex');

// A valid bcrypt hash (cost 12) used only to spend the same time as a real
// comparison when no account (or no password) is found, so response timing
// does not reveal which emails belong to real accounts (L3).
const DUMMY_PASSWORD_HASH = '$2b$12$UHPUjSOHNEwyW8wnuOesuOenDsRTM773sODjjf5ThLqLrRfE9lNyW';

export const registerUser = async (
  name: string,
  email: string,
  password: string,
  acceptTerms: boolean,
): Promise<{ user: SafeUser; verificationToken: string }> => {
  const normalizedEmail = normalizeEmail(email);
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw new ApiError(HTTP_STATUS.CONFLICT, 'Email already in use');
  }

  const passwordHash = await bcrypt.hash(password, Number(env.BCRYPT_SALT_ROUNDS));
  const rawToken = createRawToken();

  try {
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name,
          email: normalizedEmail,
          passwordHash,
          // EP-01, FR-103
          ...(acceptTerms
            ? { termsAcceptedAt: new Date(), termsVersion: env.TERMS_VERSION }
            : {}),
        },
        select: publicUserSelect,
      });

      await tx.emailVerificationToken.create({
        data: {
          userId: created.id,
          tokenHash: hashToken(rawToken),
          expiresAt: new Date(Date.now() + verificationTokenTtl()),
        },
      });

      return created;
    });

    return { user: toSafeUser(user), verificationToken: rawToken };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new ApiError(HTTP_STATUS.CONFLICT, 'Email already in use');
    }
    throw err;
  }
};

export const validateCredentials = async (
  email: string,
  password: string,
): Promise<SafeUser> => {
  const normalizedEmail = normalizeEmail(email);
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

  // No account, or no password (the account was made with Google or GitHub).
  // Run one bcrypt.compare against a dummy hash anyway, so the response takes the
  // same time as a real login and timing cannot reveal which emails exist (L3).
  // The message is the same either way. "Forgot password" gives it a password.
  if (!user?.passwordHash) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH).catch(() => undefined);
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid email or password');
  }

  let isValid = false;
  try {
    isValid = await bcrypt.compare(password, user.passwordHash);
  } catch {
    // Malformed stored hash must still fail with 401, not a 500
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid email or password');
  }

  if (!isValid) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid email or password');
  }

  // EP-02: checked after the password, so a stranger cannot learn that an account is disabled.
  if (user.disabledAt) throw accountDisabled();

  return toSafeUser(user);
};

export const getUserById = async (id: string): Promise<SafeUser> => {
  const user = await prisma.user.findUnique({
    where: { id },
    select: publicUserSelect,
  });
  if (!user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'User no longer exists');
  }
  return toSafeUser(user);
};

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export const issueTokens = async (user: SafeUser): Promise<AuthTokens> => {
  const accessToken = generateAccessToken({ id: user.id, role: user.role });
  const refreshToken = generateRefreshToken({ id: user.id });

  await prisma.refreshToken.create({
    data: {
      tokenHash: hashRefreshToken(refreshToken),
      userId: user.id,
      expiresAt: new Date(Date.now() + parseDurationToMs(env.REFRESH_TOKEN_EXPIRES_IN)),
    },
  });

  return { accessToken, refreshToken };
};

export const rotateRefreshToken = async (rawRefreshToken: string): Promise<AuthTokens> => {
  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid or expired session');
  }

  const now = new Date();
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  // Not found or expired: a plain 401, nothing to contain.
  if (!stored || stored.expiresAt < now) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid or expired session');
  }

  // Already revoked but presented again: this is reuse/replay of a rotated token,
  // the signature of a stolen refresh token. Treat the whole chain as compromised
  // and revoke every session for the user before returning 401 (H3).
  if (stored.revokedAt) {
    await revokeAllSessions(stored.userId);
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid or expired session');
  }

  const updated = await prisma.refreshToken.updateMany({
    where: { id: stored.id, revokedAt: null },
    data: { revokedAt: now },
  });

  if (updated.count === 0) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid or expired session');
  }

  // A login at the same moment as the block can leave a session behind. It ends here.
  const user = await prisma.user.findUnique({ where: { id: payload.id } });
  if (!user) throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'User no longer exists');
  if (user.disabledAt) throw accountDisabled();
  return issueTokens(toSafeUser(user));
};

export const revokeRefreshToken = async (rawRefreshToken: string): Promise<void> => {
  const tokenHash = hashRefreshToken(rawRefreshToken);
  await prisma.refreshToken
    .update({
      where: { tokenHash },
      data: { revokedAt: new Date() },
    })
    .catch(() => {
      // Token didn't exist / already gone — logout should still succeed.
    });
};

export const revokeAllSessions = async (userId: string): Promise<void> => {
  const now = new Date();
  // Revoke every live refresh token for the user...
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: now },
  });
  // ...and move the "sessions valid after" marker forward so that any access
  // token minted before now is rejected by the auth middleware, closing the
  // up-to-15-minute window where a stateless access token outlives logout (M7).
  await prisma.user.update({
    where: { id: userId },
    data: { sessionsValidFrom: now },
  });
};

export type VerifyEmailResult = {
  emailVerifiedAt: Date;
  alreadyVerified: boolean;
};

export const verifyEmail = async (rawToken: string): Promise<VerifyEmailResult> => {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, emailVerifiedAt: true, disabledAt: true } } },
  });

  if (!record) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Invalid verification link');
  }

  if (record.user.disabledAt) throw accountDisabled();

  if (record.usedAt || record.user.emailVerifiedAt) {
    const emailVerifiedAt = record.user.emailVerifiedAt ?? record.usedAt ?? new Date();
    return { emailVerifiedAt, alreadyVerified: true };
  }

  if (record.expiresAt < new Date()) {
    throw new ApiError(HTTP_STATUS.GONE, 'This verification link has expired');
  }

  const verifiedAt = new Date();
  const consumed = await prisma.$transaction(async (tx) => {
    const claim = await tx.emailVerificationToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: verifiedAt },
    });

    if (claim.count === 0) {
      return false;
    }

    const { count } = await tx.user.updateMany({
      where: { id: record.userId, disabledAt: null },
      data: { emailVerifiedAt: verifiedAt },
    });
    if (count === 0) throw accountDisabled();
    return true;
  });

  if (!consumed) {
    // Used by another request, or removed because the owner signed in with Google or GitHub.
    const current = await prisma.user.findUnique({
      where: { id: record.userId },
      select: { emailVerifiedAt: true, disabledAt: true },
    });
    if (current?.disabledAt) throw accountDisabled();
    return {
      emailVerifiedAt: current?.emailVerifiedAt ?? verifiedAt,
      alreadyVerified: true,
    };
  }

  return { emailVerifiedAt: verifiedAt, alreadyVerified: false };
};

export const resendVerificationEmail = async (email: string): Promise<void> => {
  const normalizedEmail = normalizeEmail(email);
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (!user || user.emailVerifiedAt || user.disabledAt) {
    return;
  }

  // resendVerificationLimiter already told the caller about the limits, for any address. These rows
  // also count after a restart. No error here: it would show that this account exists (#399).
  const now = Date.now();
  const recent = await prisma.emailVerificationToken.findMany({
    where: { userId: user.id, createdAt: { gt: new Date(now - DAY_MS) } },
    orderBy: { createdAt: 'desc' },
    take: VERIFICATION_EMAILS_PER_DAY,
    select: { createdAt: true },
  });
  const newest = recent[0]?.createdAt.getTime() ?? 0;
  if (recent.length >= VERIFICATION_EMAILS_PER_DAY || now - newest < VERIFICATION_EMAIL_WAIT_MS) {
    logger.info({ userId: user.id }, 'Verification email not sent again: limit reached');
    return;
  }

  const rawToken = createRawToken();
  await prisma.emailVerificationToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + verificationTokenTtl()),
    },
  });

  try {
    await emailService.sendVerificationEmail(user.email, rawToken);
  } catch (err) {
    // Non-enumerating endpoint — swallow send failures after token create.
    logger.error({ err, to: user.email }, 'Failed to send verification email');
  }
};

export const requestPasswordReset = async (email: string): Promise<void> => {
  const normalizedEmail = normalizeEmail(email);
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (!user || user.disabledAt) {
    return;
  }

  const rawToken = createRawToken();
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + passwordResetTokenTtl()),
    },
  });

  try {
    await emailService.sendPasswordResetEmail(user.email, rawToken);
  } catch (err) {
    // Non-enumerating endpoint — swallow send failures.
    logger.error({ err, to: user.email }, 'Failed to send password reset email');
  }
};

export const resetPassword = async (rawToken: string, newPassword: string): Promise<void> => {
  if (!newPassword || newPassword.length < PASSWORD_MIN_LENGTH) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, PASSWORD_MIN_MESSAGE);
  }

  const tokenHash = hashToken(rawToken);
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });

  if (!record) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Invalid reset link');
  }

  if (record.usedAt) {
    throw new ApiError(HTTP_STATUS.GONE, 'This reset link has already been used');
  }

  if (record.expiresAt < new Date()) {
    throw new ApiError(HTTP_STATUS.GONE, 'This reset link has expired');
  }

  const passwordHash = await bcrypt.hash(newPassword, Number(env.BCRYPT_SALT_ROUNDS));
  const usedAt = new Date();

  await prisma.$transaction(async (tx) => {
    const claim = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt },
    });

    if (claim.count === 0) {
      throw new ApiError(HTTP_STATUS.GONE, 'This reset link has already been used');
    }

    // Burn every other outstanding reset token for this user, so a second link
    // sent earlier cannot still change the password after this reset (L11).
    await tx.passwordResetToken.updateMany({
      where: { userId: record.userId, usedAt: null },
      data: { usedAt },
    });

    const { count } = await tx.user.updateMany({
      where: { id: record.userId, disabledAt: null },
      // Bump sessionsValidFrom alongside the new password so stateless access
      // tokens minted before the reset are rejected too (M7).
      data: { passwordHash, sessionsValidFrom: usedAt },
    });
    if (count === 0) throw accountDisabled();
    await tx.refreshToken.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: usedAt },
    });
  });
};

export const changePassword = async (
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> => {
  if (!newPassword || newPassword.length < PASSWORD_MIN_LENGTH) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, PASSWORD_MIN_MESSAGE);
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'User no longer exists');
  }

  if (!user.passwordHash) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Your account has no password yet. Log out and use "Forgot password" to make one',
    );
  }

  let matches = false;
  try {
    matches = await bcrypt.compare(currentPassword, user.passwordHash);
  } catch {
    matches = false;
  }

  if (!matches) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Current password is incorrect');
  }

  const passwordHash = await bcrypt.hash(newPassword, Number(env.BCRYPT_SALT_ROUNDS));
  const { count } = await prisma.user.updateMany({
    where: { id: userId, disabledAt: null },
    data: { passwordHash },
  });
  if (count === 0) throw accountDisabled();

  // Someone who changes their password often does so because they suspect a
  // break-in, so evict every session (M6). The controller re-issues the current
  // device's session so the person stays signed in where they just acted.
  await revokeAllSessions(userId);
};

// Aliases matching Doc 8 §8.2 specifications
export const authenticateUser = validateCredentials;
export const revokeCurrentSession = revokeRefreshToken;
export const refreshSession = rotateRefreshToken;
