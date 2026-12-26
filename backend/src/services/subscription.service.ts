import { randomBytes } from 'node:crypto';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { FREE_TICKET_LIMIT, HTTP_STATUS } from '../constants/index.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import { PASS_CURRENCY } from './payment-methods.js';
import {
  PaymentProvider,
  PaymentStatus,
  SubscriptionStatus,
  type Prisma,
  type Subscription,
} from '@prisma/client';
import { getCheckoutProvider, isCheckoutEnabled } from '../integrations/payments/checkout-provider.js';
import logger from '../utils/logger.js';
import { settleChapaPayment } from './payment-settlement.service.js';
import type { SerializedSubscription } from '../serializers/subscription.serializer.js';
import { serializePayment, type SerializedPayment } from '../serializers/payment.serializer.js';

/**
 * Shared subscription gate (Doc 8 / FR-15).
 * Access when any subscription has currentPeriodEnd in the future, regardless of status.
 */
export const hasPaidAccess = async (
  userId: string,
  now: Date = new Date(),
): Promise<boolean> => {
  const live = await prisma.subscription.findFirst({
    where: {
      userId,
      currentPeriodEnd: { gt: now },
    },
    select: { id: true },
  });
  return live !== null;
};

export interface FreeTicketUsage {
  limit: number;
  used: number;
  remaining: number;
}

/** When the user's pass ends, or null if there is no active pass. */
export const getActivePassEnd = async (
  userId: string,
  now: Date = new Date(),
): Promise<Date | null> => {
  const live = await prisma.subscription.findFirst({
    where: { userId, currentPeriodEnd: { gt: now } },
    orderBy: { currentPeriodEnd: 'desc' },
    select: { currentPeriodEnd: true },
  });
  return live?.currentPeriodEnd ?? null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Makes other transactions that also lock this user wait until this one ends. */
export const lockUser = async (tx: Prisma.TransactionClient, userId: string): Promise<void> => {
  await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
};

/**
 * Give the user one pass length for this payment: from now, or from the end of a pass that is still
 * running (FR-66, A-84). Always call it inside the transaction that marks the payment as succeeded.
 * The lock stops two payments at the same moment from both extending the same old date.
 */
export const startOrExtendPass = async (
  tx: Prisma.TransactionClient,
  userId: string,
  paymentId: string,
  now: Date = new Date(),
): Promise<Subscription> => {
  await lockUser(tx, userId);
  const live = await tx.subscription.findFirst({
    where: { userId, currentPeriodEnd: { gt: now } },
    orderBy: { currentPeriodEnd: 'desc' },
  });
  // An ended pass keeps its status, and the database allows one active or past_due row per user
  // (DR-02). So that row is used again instead of adding a second one.
  const open = await tx.subscription.findFirst({
    where: {
      userId,
      status: { in: [SubscriptionStatus.active, SubscriptionStatus.past_due] },
    },
  });
  const current = open ?? live;
  const start = live?.currentPeriodEnd ?? now;
  const data = {
    status: SubscriptionStatus.active,
    currentPeriodEnd: new Date(start.getTime() + env.PASS_DURATION_DAYS * DAY_MS),
    canceledAt: null,
    // A new end date needs a new reminder.
    renewalReminderSentAt: null,
    payments: { connect: { id: paymentId } },
  };
  return current
    ? tx.subscription.update({ where: { id: current.id }, data })
    : tx.subscription.create({ data: { ...data, user: { connect: { id: userId } } } });
};

/**
 * Free-trial usage: every ticket ever assigned counts, including abandoned ones,
 * so abandoning cannot be used to get unlimited free tickets.
 */
export const getFreeTicketUsage = async (userId: string): Promise<FreeTicketUsage> => {
  const used = await prisma.ticket.count({ where: { userId } });
  return {
    limit: FREE_TICKET_LIMIT,
    used,
    remaining: Math.max(FREE_TICKET_LIMIT - used, 0),
  };
};

/**
 * Ticket gate: subscribers are unlimited, everyone else gets FREE_TICKET_LIMIT tickets.
 */
export const assertCanAssignTicket = async (userId: string): Promise<void> => {
  if (await hasPaidAccess(userId)) return;

  const usage = await getFreeTicketUsage(userId);
  if (usage.remaining === 0) {
    throw new ApiError(
      HTTP_STATUS.PAYMENT_REQUIRED,
      `You have used your ${usage.limit} free tickets. An active subscription is required to continue`,
    );
  }
};

/**
 * Start checkout session for subscription (EP-13 / FR-17).
 */
export const createCheckout = async (userId: string): Promise<{ checkoutUrl: string }> => {
  const provider = getCheckoutProvider();

  if (await hasPaidAccess(userId)) {
    throw new ApiError(HTTP_STATUS.CONFLICT, 'You already have an active subscription');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, name: true },
  });

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  // L4: price and currency come from the single source of truth, never an invented fallback. A
  // misconfiguration (no price set) fails closed instead of silently charging a made-up 29 ETB.
  if (env.PASS_PRICE_ETB === undefined) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'This payment method is not available',
      API_ERROR_CODES.PROVIDER_DISABLED,
    );
  }
  const amount = env.PASS_PRICE_ETB;
  const currency = PASS_CURRENCY;
  const txRef = `chapa-${userId.slice(0, 8)}-${Date.now()}-${randomBytes(4).toString('hex')}`;

  await prisma.payment.create({
    data: {
      userId,
      chapaTxRef: txRef,
      amount,
      currency,
      status: PaymentStatus.pending,
    },
  });

  const nameParts = (user.name || '').trim().split(/\s+/);
  const firstName = nameParts[0] || 'Customer';
  const lastName = nameParts.slice(1).join(' ') || undefined;

  // Chapa posts the webhook to the API, which lives on the same origin as the GitHub OAuth callback, not the frontend.
  const apiOrigin = new URL(env.GITHUB_CALLBACK_URL).origin;
  const callbackUrl = `${apiOrigin}/api/v1/webhooks/chapa`;
  const returnUrl = env.CHAPA_RETURN_URL;

  const { checkoutUrl } = await provider.initializePayment({
    amount,
    currency,
    email: user.email,
    firstName,
    lastName,
    txRef,
    callbackUrl,
    returnUrl,
  });

  return { checkoutUrl };
};

const PENDING_VERIFY_WINDOW_MS = 24 * 60 * 60 * 1000;
const PENDING_VERIFY_MAX = 5;

/**
 * Ask Chapa for the real outcome of this user's recent pending payments. Chapa's webhook is
 * the primary path, but it can be delayed or never arrive (wrong callback URL, test mode),
 * which would leave a paid checkout pending forever. A provider error leaves the payment
 * pending so the next status poll retries.
 */
export const verifyPendingPayments = async (userId: string): Promise<void> => {
  if (!isCheckoutEnabled()) return;
  const provider = getCheckoutProvider();

  const pending = await prisma.payment.findMany({
    where: {
      userId,
      // Manual intents are also `pending`, but Chapa knows nothing about them.
      provider: PaymentProvider.chapa,
      status: PaymentStatus.pending,
      createdAt: { gt: new Date(Date.now() - PENDING_VERIFY_WINDOW_MS) },
    },
    orderBy: { createdAt: 'desc' },
    take: PENDING_VERIFY_MAX,
    select: { chapaTxRef: true, amount: true, currency: true },
  });

  for (const payment of pending) {
    const txRef = payment.chapaTxRef;
    if (!txRef) continue;
    try {
      const result = await provider.verifyTransaction(txRef);
      const status = result.status.toLowerCase();

      if (status === 'success') {
        const paidInFull =
          Number(result.amount ?? 0) >= Number(String(payment.amount)) &&
          (result.currency ?? payment.currency).toUpperCase() === payment.currency.toUpperCase();
        if (!paidInFull) {
          logger.warn({ txRef }, 'Chapa reported success with a mismatched amount');
          continue;
        }
        await settleChapaPayment(txRef, 'succeeded');
      } else if (status === 'failed' || status === 'failure') {
        await settleChapaPayment(txRef, 'failed');
      }
    } catch (error) {
      logger.warn(
        { txRef, err: error instanceof Error ? error.message : error },
        'Could not verify pending Chapa payment',
      );
    }
  }
};

/**
 * Get current subscription status and access flag (EP-15).
 */
export const getSubscriptionStatus = async (
  userId: string,
): Promise<{
  subscription: SerializedSubscription | null;
  hasAccess: boolean;
  freeTickets: FreeTicketUsage;
}> => {
  if (!(await hasPaidAccess(userId))) {
    await verifyPendingPayments(userId);
  }

  const subscription = await prisma.subscription.findFirst({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });
  const hasAccess = await hasPaidAccess(userId);
  const freeTickets = await getFreeTicketUsage(userId);

  return {
    freeTickets,
    subscription: subscription
      ? {
          id: subscription.id,
          status: subscription.status,
          currentPeriodEnd:
            subscription.currentPeriodEnd instanceof Date
              ? subscription.currentPeriodEnd.toISOString()
              : String(subscription.currentPeriodEnd),
          canceledAt:
            subscription.canceledAt instanceof Date
              ? subscription.canceledAt.toISOString()
              : (subscription.canceledAt ?? null),
        }
      : null,
    hasAccess,
  };
};

/**
 * Cancel an active subscription (EP-16).
 */
export const cancelSubscription = async (userId: string): Promise<SerializedSubscription> => {
  const subscription = await prisma.subscription.findFirst({
    where: {
      userId,
      status: { in: [SubscriptionStatus.active, SubscriptionStatus.past_due] },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!subscription) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'No active subscription found to cancel');
  }

  const updated = await prisma.subscription.update({
    where: { id: subscription.id },
    data: {
      status: SubscriptionStatus.canceled,
      canceledAt: new Date(),
    },
  });

  return {
    id: updated.id,
    status: updated.status,
    currentPeriodEnd:
      updated.currentPeriodEnd instanceof Date
        ? updated.currentPeriodEnd.toISOString()
        : String(updated.currentPeriodEnd),
    canceledAt:
      updated.canceledAt instanceof Date
        ? updated.canceledAt.toISOString()
        : (updated.canceledAt ?? null),
  };
};

/**
 * List payment history for a user (EP-17).
 */
export const listPayments = async (userId: string): Promise<SerializedPayment[]> => {
  const payments = await prisma.payment.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });

  return payments.map(serializePayment);
};
