import { PaymentProvider, PaymentStatus, Prisma, type Payment } from '@prisma/client';
import { prisma } from '../config/db.js';

/** Any client that can read and write: the shared one, or the one inside a transaction. */
export type DbClient = Prisma.TransactionClient;

export const MANUAL_PROVIDERS: PaymentProvider[] = [
  PaymentProvider.manual_cbe,
  PaymentProvider.manual_telebirr,
];

/** Statuses that hold a transaction reference (DR-14). Rejected and expired payments release it. */
export const REFERENCE_HOLDING_STATUSES: PaymentStatus[] = [
  PaymentStatus.succeeded,
  PaymentStatus.under_review,
];

/** Partial unique indexes from the hand-written SQL in the payment_product_phase migration. */
export const PAYMENT_INDEX = {
  oneOpenIntent: 'payment_one_open_intent_per_user',
  referenceClaimedOnce: 'payment_reference_claimed_once',
  intentCode: 'Payment_intentCode_key',
} as const;

const REFERENCE_FORMAT = /^[A-Z0-9]{6,40}$/;

/** Trim, remove spaces and uppercase, so the same receipt always gives the same reference. */
export const normalizeReference = (raw: string): string => raw.replace(/\s+/g, '').toUpperCase();

/** Expects a normalized reference: 6 to 40 letters and digits (Doc 14 §14.8 EP-37). */
export const isValidReference = (reference: string): boolean => REFERENCE_FORMAT.test(reference);

/** The payment that currently holds this reference for this method, if any. */
export const findPaymentHoldingReference = async (
  provider: PaymentProvider,
  reference: string,
  db: DbClient = prisma,
): Promise<Payment | null> =>
  db.payment.findFirst({
    where: {
      provider,
      externalRef: normalizeReference(reference),
      status: { in: REFERENCE_HOLDING_STATUSES },
    },
  });

/**
 * The user's pending manual intent, if any. The database allows only one (DR-13).
 * It can already be past expiresAt, so the caller must check that.
 */
export const findPendingIntent = async (
  userId: string,
  db: DbClient = prisma,
): Promise<Payment | null> =>
  db.payment.findFirst({
    where: { userId, status: PaymentStatus.pending, provider: { in: MANUAL_PROVIDERS } },
  });

/** True when the error is a unique violation of exactly this index. */
export const isUniqueViolation = (
  error: unknown,
  index: (typeof PAYMENT_INDEX)[keyof typeof PAYMENT_INDEX],
): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002' &&
  JSON.stringify(error.meta ?? {}).includes(index);
