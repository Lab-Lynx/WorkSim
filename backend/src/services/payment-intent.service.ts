import { randomInt } from 'node:crypto';
import { PaymentStatus, type Payment } from '@prisma/client';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { HTTP_STATUS } from '../constants/index.js';
import type { ManualMethod } from '../integrations/payments/manual-verifier.js';
import { formatMoney } from '../serializers/payment.serializer.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import { findPendingIntent, isUniqueViolation, PAYMENT_INDEX } from './payment-lookup.service.js';
import {
  getPayee,
  isManualMethodOpen,
  MANUAL_METHODS,
  PASS_CURRENCY,
  PROVIDER_BY_METHOD,
  type Payee,
} from './payment-methods.js';
import { getActivePassEnd, getFreeTicketUsage } from './subscription.service.js';

/** No 0/O, 1/I/L: people copy this code by hand into a bank app. */
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_LENGTH = 6;
const MAX_CREATE_TRIES = 5;
const HOUR_MS = 60 * 60 * 1000;

export const generateIntentCode = (): string => {
  let code = 'WS-';
  for (let i = 0; i < CODE_LENGTH; i += 1) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
};

export interface PaymentInfo {
  /** Null while PASS_PRICE_ETB is not set. No method is enabled then. */
  price: string | null;
  currency: string;
  durationDays: number;
  freeTicketsTotal: number;
  freeTicketsUsed: number;
  methods: { method: ManualMethod; enabled: boolean; payee: Payee | null }[];
  supportEmail: string | null;
  activePassEndsAt: Date | null;
}

/** EP-35: what the billing page needs before the user picks a method. */
export const getPaymentInfo = async (userId: string): Promise<PaymentInfo> => {
  const [usage, activePassEndsAt] = await Promise.all([
    getFreeTicketUsage(userId),
    getActivePassEnd(userId),
  ]);
  return {
    price: env.PASS_PRICE_ETB === undefined ? null : formatMoney(env.PASS_PRICE_ETB),
    currency: PASS_CURRENCY,
    durationDays: env.PASS_DURATION_DAYS,
    freeTicketsTotal: usage.limit,
    freeTicketsUsed: usage.used,
    methods: MANUAL_METHODS.map((method) => {
      const enabled = isManualMethodOpen(method);
      return { method, enabled, payee: enabled ? getPayee(method) : null };
    }),
    supportEmail: env.SUPPORT_EMAIL ?? null,
    activePassEndsAt,
  };
};

const isPastExpiry = (intent: Payment, now: Date): boolean =>
  intent.expiresAt !== null && intent.expiresAt <= now;

/** Closes an intent only while it is still pending, so a finished payment is never overwritten. */
export const expireIntent = async (id: string): Promise<void> => {
  await prisma.payment.updateMany({
    where: { id, status: PaymentStatus.pending },
    data: { status: PaymentStatus.expired },
  });
};

/**
 * EP-36: open an intent, or return the one that is already open for this method (A-83).
 * Two requests at the same moment both try to insert. The database lets one win, and the loser
 * loops and finds the winner's intent.
 */
export const createIntent = async (
  userId: string,
  method: ManualMethod,
): Promise<{ intent: Payment; created: boolean }> => {
  if (!isManualMethodOpen(method) || env.PASS_PRICE_ETB === undefined) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'This payment method is not available',
      API_ERROR_CODES.PROVIDER_DISABLED,
    );
  }
  const provider = PROVIDER_BY_METHOD[method];
  const amount = formatMoney(env.PASS_PRICE_ETB);

  for (let attempt = 1; attempt <= MAX_CREATE_TRIES; attempt += 1) {
    const now = new Date();
    const open = await findPendingIntent(userId);
    if (open && open.provider === provider && !isPastExpiry(open, now)) {
      return { intent: open, created: false };
    }
    if (open) await expireIntent(open.id);

    try {
      const intent = await prisma.payment.create({
        data: {
          userId,
          provider,
          amount,
          currency: PASS_CURRENCY,
          intentCode: generateIntentCode(),
          expiresAt: new Date(now.getTime() + env.PAYMENT_INTENT_TTL_HOURS * HOUR_MS),
        },
      });
      return { intent, created: true };
    } catch (error) {
      const raced =
        isUniqueViolation(error, PAYMENT_INDEX.oneOpenIntent) ||
        isUniqueViolation(error, PAYMENT_INDEX.intentCode);
      if (!raced) throw error;
    }
  }
  throw new ApiError(HTTP_STATUS.CONFLICT, 'Could not start the payment, please try again');
};

/** EP-38: the open intent, or null. An intent past its expiry is closed here. */
export const getCurrentIntent = async (userId: string): Promise<Payment | null> => {
  const open = await findPendingIntent(userId);
  if (!open) return null;
  if (isPastExpiry(open, new Date())) {
    await expireIntent(open.id);
    return null;
  }
  return open;
};
