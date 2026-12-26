import { PaymentStatus, SubscriptionStatus } from '@prisma/client';
import { prisma } from '../config/db.js';
import { getCheckoutProvider, isCheckoutEnabled } from '../integrations/payments/checkout-provider.js';
import logger from '../utils/logger.js';
import { startOrExtendPass } from './subscription.service.js';

export type PaymentOutcome = 'succeeded' | 'failed';

/**
 * L4: the webhook only asserts a status; it carries no trustworthy amount. Before granting a pass,
 * ask Chapa for the real transaction and require success plus the full price in the right currency.
 * Fail closed: anything we cannot confirm (provider off, verify error, underpaid, wrong currency)
 * returns false and leaves the payment pending for a later poll, so a forged or underpaid "success"
 * never grants access. Mirrors the paidInFull check in subscription.service.ts verifyPendingPayments.
 */
const chapaConfirmsPaidInFull = async (txRef: string): Promise<boolean> => {
  if (!isCheckoutEnabled()) return false;
  const payment = await prisma.payment.findUnique({
    where: { chapaTxRef: txRef },
    select: { amount: true, currency: true, status: true },
  });
  if (!payment || payment.status !== PaymentStatus.pending) return false;

  let verified: { status: string; amount?: string; currency?: string };
  try {
    verified = await getCheckoutProvider().verifyTransaction(txRef);
  } catch (error) {
    logger.warn(
      { txRef, err: error instanceof Error ? error.message : error },
      'Could not confirm Chapa transaction before granting a pass',
    );
    return false;
  }
  if (verified.status.toLowerCase() !== 'success') {
    logger.warn({ txRef, status: verified.status }, 'Chapa did not confirm success before granting');
    return false;
  }
  const paidInFull =
    Number(verified.amount ?? 0) >= Number(String(payment.amount)) &&
    (verified.currency ?? payment.currency).toUpperCase() === payment.currency.toUpperCase();
  if (!paidInFull) {
    logger.warn({ txRef }, 'Chapa transaction did not cover the full price; not granting a pass');
    return false;
  }
  return true;
};

/**
 * Apply a final Chapa result to a pending payment. Shared by the webhook and the
 * verify-on-return fallback; only a payment that is still pending is ever changed,
 * so running both paths for the same transaction is safe.
 */
export const settleChapaPayment = async (
  txRef: string,
  outcome: PaymentOutcome,
): Promise<void> => {
  // Re-verify with Chapa before the transaction, so the HTTP call does not hold a row lock open.
  if (outcome === 'succeeded' && !(await chapaConfirmsPaidInFull(txRef))) return;

  await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { chapaTxRef: txRef } });
    if (!payment || payment.status !== PaymentStatus.pending) return;

    if (outcome === 'succeeded') {
      const paidAt = new Date();
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.succeeded, paidAt },
      });
      await startOrExtendPass(tx, payment.userId, payment.id, paidAt);
    } else {
      await tx.payment.update({ where: { id: payment.id }, data: { status: PaymentStatus.failed } });
      await tx.subscription.updateMany({
        where: { userId: payment.userId, status: SubscriptionStatus.active },
        data: { status: SubscriptionStatus.past_due },
      });
    }
  });
};
