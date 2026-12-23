import { randomBytes } from 'node:crypto';
import { prisma } from '../../backend/src/config/db.js';
import { hashToken } from '../../backend/src/utils/hashToken.js';

/**
 * Fake mailer link retrieval helper for Playwright browser journeys (Doc 17 §17.1, §17.10).
 * Returns a working link for the latest token of the given email address.
 *
 * The database only stores token hashes, so the emailed token cannot be read back.
 * Instead, the latest row is re-keyed to a new token that the test knows.
 */
export async function getLatestVerificationLink(email: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      emailVerificationTokens: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
  });

  if (!user || user.emailVerificationTokens.length === 0) {
    return null;
  }

  const rawToken = randomBytes(32).toString('hex');
  await prisma.emailVerificationToken.update({
    where: { id: user.emailVerificationTokens[0].id },
    data: { tokenHash: hashToken(rawToken) },
  });
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  return `${clientUrl}/verify-email?token=${rawToken}`;
}

export async function getLatestPasswordResetLink(email: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      passwordResetTokens: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
  });

  if (!user || user.passwordResetTokens.length === 0) {
    return null;
  }

  const rawToken = randomBytes(32).toString('hex');
  await prisma.passwordResetToken.update({
    where: { id: user.passwordResetTokens[0].id },
    data: { tokenHash: hashToken(rawToken) },
  });
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  return `${clientUrl}/reset-password?token=${rawToken}`;
}
