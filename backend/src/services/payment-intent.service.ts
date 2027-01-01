import { randomInt } from 'node:crypto';
import { PaymentStatus, type Payment, type PayeeAccount } from '@prisma/client';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { HTTP_STATUS } from '../constants/index.js';
import type { ManualMethod } from '../integrations/payments/manual-verifier.js';
import { formatMoney } from '../serializers/payment.serializer.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import {
  listEnabledAccountsByMethod,
  resolveAccountForIntent,
  toPayee,
  type PayeeAccountView,
} from './payee-account.service.js';
import { findPendingIntent, isUniqueViolation, PAYMENT_INDEX } from './payment-lookup.service.js';
import {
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

/** An intent always carries the account it must be paid into, so the screen can show it. */
export type IntentWithPayee = Payment & { payeeAccount: PayeeAccount | null };

const withPayee = { payeeAccount: true } as const;

export const generateIntentCode = (): string => {
  let code = 'WS-';
  for (let i = 0; i < CODE_LENGTH; i += 1) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
};

/** One account as the billing page lists it, so a user can pick which one to pay into. */
export interface PaymentMethodAccount {
  id: string | null;
  label: string | null;
  holderName: string;
  value: string;
}

export interface PaymentMethodInfo {
  method: ManualMethod;
  enabled: boolean;
  /** The default account, in the shape the page has always shown. Null when the method is closed. */
  payee: Payee | null;
  accounts: PaymentMethodAccount[];
}

export interface PaymentInfo {
  /** Null while PASS_PRICE_ETB is not set. No method is enabled then. */
  price: string | null;
  currency: string;
  durationDays: number;
  freeTicketsTotal: number;
  freeTicketsUsed: number;
  methods: PaymentMethodInfo[];
  supportEmail: string | null;
  activePassEndsAt: Date | null;
}

const toMethodAccount = (account: PayeeAccountView): PaymentMethodAccount => ({
  id: account.id,
  label: account.label,
  holderName: account.holderName,
  value: account.value,
});

/** EP-35: what the billing page needs before the user picks a method. */
export const getPaymentInfo = async (userId: string): Promise<PaymentInfo> => {
  const [usage, activePassEndsAt, accountsByMethod] = await Promise.all([
    getFreeTicketUsage(userId),
    getActivePassEnd(userId),
    listEnabledAccountsByMethod(),
  ]);
  const price = env.PASS_PRICE_ETB === undefined ? null : formatMoney(env.PASS_PRICE_ETB);
  return {
    price,
    currency: PASS_CURRENCY,
    durationDays: env.PASS_DURATION_DAYS,
    freeTicketsTotal: usage.limit,
    freeTicketsUsed: usage.used,
    methods: MANUAL_METHODS.map((method) => {
      const accounts = accountsByMethod.get(method) ?? [];
      // A method can be used only when it has a receiving account and the pass has a price.
      const enabled = price !== null && accounts.length > 0;
      return {
        method,
        enabled,
        payee: enabled ? toPayee(accounts[0] ?? null) : null,
        accounts: enabled ? accounts.map(toMethodAccount) : [],
      };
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
 *
 * `payeeAccountId` lets the user pay into one named account of that bank. Without it they get the
 * first enabled one. Either way the chosen account is stored on the payment, so the screen and the
 * later check agree on where the money had to go, even if an admin changes the accounts meanwhile.
 */
export const createIntent = async (
  userId: string,
  method: ManualMethod,
  payeeAccountId?: string,
): Promise<{ intent: IntentWithPayee; created: boolean }> => {
  const methodClosed = () =>
    new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'This payment method is not available',
      API_ERROR_CODES.PROVIDER_DISABLED,
    );
  if (env.PASS_PRICE_ETB === undefined) throw methodClosed();
  const account = await resolveAccountForIntent(method, payeeAccountId);
  if (!account) throw methodClosed();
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
          payeeAccountId: account.id,
        },
        include: withPayee,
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
export const getCurrentIntent = async (userId: string): Promise<IntentWithPayee | null> => {
  const open = await findPendingIntent(userId);
  if (!open) return null;
  if (isPastExpiry(open, new Date())) {
    await expireIntent(open.id);
    return null;
  }
  return open;
};
