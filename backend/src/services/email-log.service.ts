import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import logger from '../utils/logger.js';

export type EmailType =
  | 'verification'
  | 'password_reset'
  | 'payment_result'
  | 'renewal_reminder'
  | 'other';

export interface RecordEmailLogInput {
  userId?: string | null;
  type: EmailType;
  provider: string;
  status: 'sent' | 'failed';
  providerMessageId?: string | null;
  errorCode?: string | null;
}

export interface EmailCountsToday {
  sent: number;
  failed: number;
  softLimit: number;
}

/**
 * Records an email delivery attempt in EmailLog table.
 * Adheres to Doc 14 §14.2 & FR-59:
 * - Records type, provider, status (sent/failed), provider message ID, and error code.
 * - NEVER records the email body, subject, or tokens in plaintext.
 * - Fails safely without throwing so that email logging never interrupts user workflows.
 */
export async function recordEmailLog(input: RecordEmailLogInput): Promise<void> {
  try {
    const emailLogDelegate = (prisma as unknown as { emailLog?: { create: (args: unknown) => Promise<unknown> } }).emailLog;
    if (emailLogDelegate?.create) {
      await emailLogDelegate.create({
        data: {
          userId: input.userId ?? null,
          type: input.type,
          provider: input.provider,
          status: input.status,
          providerMessageId: input.providerMessageId ?? null,
          errorCode: input.errorCode ?? null,
        },
      });
    } else {
      logger.debug(
        { type: input.type, status: input.status, provider: input.provider },
        'EmailLog table not yet provisioned in schema, skipped DB persistence',
      );
    }
  } catch (err) {
    logger.error(
      { err, type: input.type, provider: input.provider, status: input.status },
      'Failed to record email log entry',
    );
  }
}

/** Today's email counts (UTC day). Throws when the database fails. */
export async function readEmailCountsToday(): Promise<EmailCountsToday> {
  const softLimit = env.EMAIL_DAILY_SOFT_LIMIT ?? 180;
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const createdAt = { gte: startOfDay };

  const [sent, failed] = await Promise.all([
    prisma.emailLog.count({ where: { status: 'sent', createdAt } }),
    prisma.emailLog.count({ where: { status: 'failed', createdAt } }),
  ]);
  if (sent >= softLimit) {
    logger.warn(
      { sent, softLimit },
      `Daily email volume (${sent}) has reached or exceeded soft limit (${softLimit}). Consider reviewing email quotas.`,
    );
  }
  return { sent, failed, softLimit };
}

/** Same counts for callers that must never fail: a database error gives zeros. */
export async function getEmailCountsToday(): Promise<EmailCountsToday> {
  try {
    return await readEmailCountsToday();
  } catch (err) {
    logger.error({ err }, 'Failed to retrieve daily email counts');
    return { sent: 0, failed: 0, softLimit: env.EMAIL_DAILY_SOFT_LIMIT ?? 180 };
  }
}
