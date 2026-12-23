import { PaymentStatus } from '@prisma/client';
import { prisma } from '../config/db.js';
import logger from '../utils/logger.js';
import { MANUAL_PROVIDERS } from './payment-lookup.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const EMAIL_LOG_DAYS = 90;
const AI_USAGE_LOG_DAYS = 180;
const TOKEN_DAYS_AFTER_EXPIRY = 7;

export interface CleanupSummary {
  deleted: {
    paymentAttempts: number;
    emailLogs: number;
    aiUsageLogs: number;
    contactMessages: number;
    tokens: number;
  };
}

/**
 * EP-58: delete data that is past its retention period (Doc 14 §14.12) and close old open intents.
 * AuditLog is kept forever, so it must never be added here. Every step only looks at the age of a
 * row, so running it twice, or again after a failed run, is safe.
 */
export const runRetentionCleanup = async (now: Date = new Date()): Promise<CleanupSummary> => {
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const yearAgo = new Date(now);
  yearAgo.setUTCFullYear(yearAgo.getUTCFullYear() - 1);

  const expired = await prisma.payment.updateMany({
    where: {
      status: PaymentStatus.pending,
      provider: { in: MANUAL_PROVIDERS },
      expiresAt: { lte: now },
    },
    data: { status: PaymentStatus.expired },
  });
  logger.info({ expiredIntents: expired.count }, 'Closed old payment intents');

  const paymentAttempts = await prisma.paymentAttempt.deleteMany({
    where: { createdAt: { lt: yearAgo } },
  });
  const emailLogs = await prisma.emailLog.deleteMany({
    where: { createdAt: { lt: daysAgo(EMAIL_LOG_DAYS) } },
  });
  const aiUsageLogs = await prisma.aiUsageLog.deleteMany({
    where: { createdAt: { lt: daysAgo(AI_USAGE_LOG_DAYS) } },
  });

  const contactMessages = await prisma.contactMessage.deleteMany({
    where: { createdAt: { lt: yearAgo } },
  });

  // Used and revoked tokens wait for their expiry too. A revoked refresh token must stay until
  // then, because it is how we notice that a stolen one is used again.
  const tokenIsOld = { where: { expiresAt: { lt: daysAgo(TOKEN_DAYS_AFTER_EXPIRY) } } };
  const tokens = await prisma.$transaction([
    prisma.refreshToken.deleteMany(tokenIsOld),
    prisma.emailVerificationToken.deleteMany(tokenIsOld),
    prisma.passwordResetToken.deleteMany(tokenIsOld),
    prisma.gitHubOAuthState.deleteMany(tokenIsOld),
  ]);

  return {
    deleted: {
      paymentAttempts: paymentAttempts.count,
      emailLogs: emailLogs.count,
      aiUsageLogs: aiUsageLogs.count,
      contactMessages: contactMessages.count,
      tokens: tokens.reduce((sum, result) => sum + result.count, 0),
    },
  };
};
