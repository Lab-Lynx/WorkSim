import { prisma } from '../../backend/src/config/db.js';

/**
 * Clock advance helper for Playwright browser journeys (Doc 17 §17.1, §17.10 TC-161).
 * Moves the intent's creation time into the past (e.g. 49 hours ago).
 * Payment has no expiresAt column yet, so createdAt is the only clock to move.
 */
export async function advanceIntentClock(intentId: string, hours = 49): Promise<void> {
  const pastDate = new Date(Date.now() - hours * 60 * 60 * 1000);
  await prisma.payment.update({
    where: { id: intentId },
    data: {
      createdAt: pastDate,
    },
  });
}

/**
 * Advances subscription period end to test pass expiration.
 */
export async function advanceSubscriptionClock(userId: string, days = 31): Promise<void> {
  const pastDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  await prisma.subscription.updateMany({
    where: { userId },
    data: {
      currentPeriodEnd: pastDate,
    },
  });
}
