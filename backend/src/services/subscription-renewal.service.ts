import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import logger from '../utils/logger.js';
import { sendRenewalReminderEmail } from './email.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Longer than an email call should ever take. The row stays locked during the call. */
const SEND_TIMEOUT_MS = 30_000;

export interface ReminderSummary {
  sent: number;
  skipped: number;
  failed: number;
}

type ReminderOutcome = 'sent' | 'skipped';

/**
 * Send one reminder. The row is locked while we send, so two runs at the same moment cannot both
 * send it: the second run skips a locked row. If the email fails, the transaction fails too, the
 * mark stays empty, and the next run tries again (TC-64).
 */
const remindOne = async (subscriptionId: string, now: Date): Promise<ReminderOutcome> =>
  prisma.$transaction(
    async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Subscription"
        WHERE "id" = ${subscriptionId} AND "renewalReminderSentAt" IS NULL
        FOR UPDATE SKIP LOCKED`;
      if (locked.length === 0) return 'skipped';

      const pass = await tx.subscription.findUniqueOrThrow({
        where: { id: subscriptionId },
        include: { user: { select: { id: true, email: true, disabledAt: true } } },
      });
      const reminderFrom = new Date(now.getTime() + env.RENEWAL_REMINDER_DAYS * DAY_MS);
      const endsLater = await tx.subscription.findFirst({
        where: { userId: pass.userId, currentPeriodEnd: { gt: pass.currentPeriodEnd } },
        select: { id: true },
      });
      // The pass can be extended between the first query and the lock.
      if (endsLater || pass.currentPeriodEnd > reminderFrom || pass.user.disabledAt) {
        return 'skipped';
      }

      await sendRenewalReminderEmail(pass.user.email, pass.currentPeriodEnd, {
        userId: pass.user.id,
        daysRemaining: Math.ceil((pass.currentPeriodEnd.getTime() - now.getTime()) / DAY_MS),
      });
      await tx.subscription.update({
        where: { id: subscriptionId },
        data: { renewalReminderSentAt: new Date() },
      });
      return 'sent';
    },
    { timeout: SEND_TIMEOUT_MS },
  );

/** EP-56: remind users whose pass ends soon, once per pass period (FR-72, A-86). */
export const sendRenewalReminders = async (now: Date = new Date()): Promise<ReminderSummary> => {
  const ending = await prisma.subscription.findMany({
    where: {
      renewalReminderSentAt: null,
      currentPeriodEnd: {
        gt: now,
        lte: new Date(now.getTime() + env.RENEWAL_REMINDER_DAYS * DAY_MS),
      },
    },
    orderBy: { currentPeriodEnd: 'asc' },
    select: { id: true },
  });

  const summary: ReminderSummary = { sent: 0, skipped: 0, failed: 0 };
  for (const { id } of ending) {
    try {
      summary[await remindOne(id, now)] += 1;
    } catch (error) {
      // One bad address must not stop the reminders for everyone else.
      summary.failed += 1;
      logger.error({ err: error, subscriptionId: id }, 'Renewal reminder failed');
    }
  }
  return summary;
};
