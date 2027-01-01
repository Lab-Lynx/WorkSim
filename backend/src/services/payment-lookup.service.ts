import {
  PaymentAttemptOutcome,
  PaymentProvider,
  PaymentStatus,
  Prisma,
  type PayeeAccount,
  type Payment,
} from '@prisma/client';
import { prisma } from '../config/db.js';
import { isLegacyCbeReference } from '../integrations/payments/manual-verifier.js';
import { MANUAL_PROVIDERS } from './payment-methods.js';

/** Any client that can read and write: the shared one, or the one inside a transaction. */
export type DbClient = Prisma.TransactionClient;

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

const REFERENCE_FORMAT = /^[A-Za-z0-9]{6,40}$/;

/**
 * Remove spaces, and use upper case where the case has no meaning, so the same receipt always gives
 * the same reference. A CBE Receipt ID keeps its case: `aB1` and `Ab1` are different receipts.
 */
export const normalizeReference = (raw: string, provider: PaymentProvider): string => {
  const reference = raw.replace(/\s+/g, '');
  return provider === PaymentProvider.manual_cbe && !isLegacyCbeReference(reference)
    ? reference
    : reference.toUpperCase();
};

/** Expects a normalized reference: 6 to 40 letters and digits (Doc 14 §14.8 EP-37). */
export const isValidReference = (reference: string): boolean => REFERENCE_FORMAT.test(reference);

/**
 * A payment that currently holds one of these references for this method, if any. A verified payment
 * saves the provider's main number, so also look at the number the user typed.
 */
export const findPaymentHoldingReference = async (
  provider: PaymentProvider,
  references: string | string[],
  db: DbClient = prisma,
): Promise<Payment | null> => {
  const known = [references].flat().map((ref) => normalizeReference(ref, provider));
  return db.payment.findFirst({
    where: {
      provider,
      OR: [
        { externalRef: { in: known }, status: { in: REFERENCE_HOLDING_STATUSES } },
        {
          status: PaymentStatus.succeeded,
          attempts: {
            some: { reference: { in: known }, outcome: PaymentAttemptOutcome.verified },
          },
        },
      ],
    },
  });
};

/**
 * The user's pending manual intent, if any. The database allows only one (DR-13).
 * It can already be past expiresAt, so the caller must check that.
 */
export const findPendingIntent = async (
  userId: string,
  db: DbClient = prisma,
): Promise<(Payment & { payeeAccount: PayeeAccount | null }) | null> =>
  db.payment.findFirst({
    where: { userId, status: PaymentStatus.pending, provider: { in: MANUAL_PROVIDERS } },
    include: { payeeAccount: true },
  });

/** True when the error is a unique violation of exactly this index. */
export const isUniqueViolation = (
  error: unknown,
  index: (typeof PAYMENT_INDEX)[keyof typeof PAYMENT_INDEX],
): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002' &&
  JSON.stringify(error.meta ?? {}).includes(index);
