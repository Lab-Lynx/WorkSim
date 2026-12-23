import { prisma } from '../../backend/src/config/db.js';

/** The open payment request of a user ended some hours ago (TC-161). */
export async function expireIntent(userId: string, hoursAgo = 1): Promise<void> {
  const { count } = await prisma.payment.updateMany({
    where: { userId, status: 'pending' },
    data: { expiresAt: new Date(Date.now() - hoursAgo * 60 * 60 * 1000) },
  });
  if (count !== 1) throw new Error(`Expected one open payment request, found ${count}`);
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
