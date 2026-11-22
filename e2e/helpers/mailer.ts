import { prisma } from '../../backend/src/config/db.js';

/**
 * Fake mailer link retrieval helper for Playwright browser journeys (Doc 17 §17.1, §17.10).
 * Retrieves the latest unexpired verification link/token for the given email address.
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

  const token = user.emailVerificationTokens[0];
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  return `${clientUrl}/verify-email?token=${token.tokenHash}`;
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

  const token = user.passwordResetTokens[0];
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  return `${clientUrl}/reset-password?token=${token.tokenHash}`;
}
