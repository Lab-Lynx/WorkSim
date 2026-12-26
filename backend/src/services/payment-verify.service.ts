import {
  PaymentAttemptOutcome,
  PaymentProvider,
  PaymentStatus,
  Prisma,
  type Payment,
  type Subscription,
} from '@prisma/client';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { HTTP_STATUS } from '../constants/index.js';
import type { VerifyResult } from '../integrations/payments/manual-verifier.js';
import { verifyManualPayment } from '../integrations/payments/verifier-runner.js';
import { formatMoney } from '../serializers/payment.serializer.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import { expireIntent } from './payment-intent.service.js';
import {
  findPaymentHoldingReference,
  isUniqueViolation,
  isValidReference,
  normalizeReference,
  PAYMENT_INDEX,
} from './payment-lookup.service.js';
import { getExpectedReceiver, METHOD_BY_PROVIDER } from './payment-methods.js';
import { notifyPaymentResult } from './payment-notify.js';
import { lockUser, startOrExtendPass } from './subscription.service.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const PAYER_NAME_MAX = 120;
const REVIEW_NOTE_MAX = 500;

/** Split a name into comparable tokens: NFKC, lowercase, collapse whitespace, drop empties. */
const nameTokens = (value: string | null | undefined): string[] =>
  (value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0);

/**
 * M8: tie a verified transfer to who paid. A reference is checked for account, amount and time, but
 * not for the payer, so a leaked receipt lets someone else claim the pass. Compare the bank's payer
 * name with the account holder, forgivingly: accept when every token of one name appears in the
 * other (a missing middle name or reordering still matches). Fail safe to review: an empty name on
 * either side returns false so the payment goes to an admin instead of auto-activating.
 */
const payerNameMatches = (
  payerName: string | null | undefined,
  userName: string | null | undefined,
): boolean => {
  const payer = nameTokens(payerName);
  const user = nameTokens(userName);
  if (payer.length === 0 || user.length === 0) return false;
  const covers = (subset: string[], superset: string[]): boolean =>
    subset.every((token) => superset.includes(token));
  return covers(payer, user) || covers(user, payer);
};

/**
 * The intent was open when the check started. It can be closed while we wait for the provider, for
 * example when the user picks another method. The money is already sent, so the result still counts.
 */
const CLOSABLE_STATUSES: PaymentStatus[] = [PaymentStatus.pending, PaymentStatus.expired];

export type VerifyIntentResult =
  | { state: 'succeeded'; payment: Payment; subscription: Subscription }
  | { state: 'under_review'; payment: Payment };

const referenceUsed = () =>
  new ApiError(
    HTTP_STATUS.CONFLICT,
    'This transaction reference was already used',
    API_ERROR_CODES.REFERENCE_ALREADY_USED,
  );

const notOpen = () =>
  new ApiError(
    HTTP_STATUS.CONFLICT,
    'This payment is already closed',
    API_ERROR_CODES.INTENT_NOT_OPEN,
  );

/** Milliseconds until one more try is allowed. `times` is newest first. */
const waitFor = (times: Date[], max: number, windowMs: number, now: number): number => {
  const blocking = times[max - 1];
  return blocking ? blocking.getTime() + windowMs - now : 0;
};

/**
 * Check the limits and save the attempt in one step, under a lock on the user. Counting first and
 * saving after the provider call would let parallel requests go over the limit (FR-67). The row
 * starts as `provider_unavailable`, which is also right if we crash during the call.
 */
const reserveAttempt = async (
  userId: string,
  paymentId: string,
  reference: string,
): Promise<string> =>
  prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const now = Date.now();
    const recent = await tx.paymentAttempt.findMany({
      where: { userId, createdAt: { gt: new Date(now - DAY_MS) } },
      orderBy: { createdAt: 'desc' },
      take: Math.max(env.PAYMENT_VERIFY_MAX_PER_DAY, env.PAYMENT_VERIFY_MAX_PER_HOUR),
      select: { createdAt: true },
    });
    const times = recent.map((row) => row.createdAt);
    const waitMs = Math.max(
      waitFor(times, env.PAYMENT_VERIFY_MAX_PER_HOUR, HOUR_MS, now),
      waitFor(times, env.PAYMENT_VERIFY_MAX_PER_DAY, DAY_MS, now),
    );
    if (waitMs > 0) {
      throw new ApiError(
        HTTP_STATUS.TOO_MANY_REQUESTS,
        `Too many attempts. Try again in ${Math.ceil(waitMs / 1000)} seconds`,
        API_ERROR_CODES.TOO_MANY_ATTEMPTS,
      );
    }
    const attempt = await tx.paymentAttempt.create({
      data: {
        userId,
        paymentId,
        reference,
        outcome: PaymentAttemptOutcome.provider_unavailable,
      },
    });
    return attempt.id;
  });

const setOutcome = async (attemptId: string, outcome: PaymentAttemptOutcome): Promise<void> => {
  await prisma.paymentAttempt.update({ where: { id: attemptId }, data: { outcome } });
};

/** The verifier already checks these. Money depends on them, so we do not rely on it alone. */
const recheck = (result: VerifyResult, payment: Payment): VerifyResult => {
  if (result.outcome !== 'verified') return result;
  if (payment.amount.gt(result.amount)) {
    return { outcome: 'amount_too_low', foundAmount: result.amount };
  }
  if (result.paidAt < payment.createdAt) return { outcome: 'too_early', paidAt: result.paidAt };
  return result;
};

const refusalMessage = (result: VerifyResult, payment: Payment): string => {
  switch (result.outcome) {
    case 'amount_too_low':
      return `The payment is ${formatMoney(result.foundAmount)} ${payment.currency}, but the price is ${formatMoney(payment.amount)} ${payment.currency}`;
    case 'wrong_receiver':
      return 'This payment was sent to a different account';
    case 'too_early':
      return 'This payment was made before you started here';
    default:
      return 'We could not find this payment';
  }
};

const activate = async (
  payment: Payment,
  reference: string,
  attemptId: string,
  result: Extract<VerifyResult, { outcome: 'verified' }>,
): Promise<{ payment: Payment; subscription: Subscription }> =>
  prisma.$transaction(async (tx) => {
    // One CBE transfer has a Receipt ID and an FT reference. Both must count as the same payment,
    // or a user could get two passes for it. We save the provider's main number.
    const known = (result.references ?? [])
      .map((ref) => normalizeReference(ref, payment.provider))
      .filter(isValidReference);
    if (await findPaymentHoldingReference(payment.provider, [...known, reference], tx)) {
      throw referenceUsed();
    }
    const extra = new Prisma.Decimal(result.amount).minus(payment.amount);
    const claimed = await tx.payment.updateMany({
      where: { id: payment.id, status: { in: CLOSABLE_STATUSES } },
      data: {
        status: PaymentStatus.succeeded,
        externalRef: known[0] ?? reference,
        verifiedAt: new Date(),
        paidAt: result.paidAt,
        payerName: result.payerName?.slice(0, PAYER_NAME_MAX) ?? null,
        overpaidBy: extra.gt(0) ? extra : null,
      },
    });
    if (claimed.count !== 1) throw notOpen();
    const subscription = await startOrExtendPass(tx, payment.userId, payment.id);
    await tx.paymentAttempt.update({
      where: { id: attemptId },
      data: { outcome: PaymentAttemptOutcome.verified },
    });
    return {
      payment: await tx.payment.findUniqueOrThrow({ where: { id: payment.id } }),
      subscription,
    };
  });

const sendToReview = async (
  payment: Payment,
  reference: string,
  details?: { reviewNote?: string; payerName?: string | null },
): Promise<Payment> => {
  const moved = await prisma.payment.updateMany({
    where: { id: payment.id, status: { in: CLOSABLE_STATUSES } },
    data: {
      status: PaymentStatus.under_review,
      externalRef: reference,
      ...(details?.reviewNote ? { reviewNote: details.reviewNote.slice(0, REVIEW_NOTE_MAX) } : {}),
      ...(details && 'payerName' in details
        ? { payerName: details.payerName?.slice(0, PAYER_NAME_MAX) ?? null }
        : {}),
    },
  });
  if (moved.count !== 1) throw notOpen();
  return prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
};

/**
 * EP-37: check the user's bank or wallet reference. The order of the checks is fixed by
 * Doc 14 §14.8. Price, status and provider always come from our own row, never from the request.
 */
export const verifyIntent = async (
  userId: string,
  intentId: string,
  rawReference: string,
): Promise<VerifyIntentResult> => {
  const payment = await prisma.payment.findFirst({ where: { id: intentId, userId } });
  if (!payment || payment.provider === PaymentProvider.chapa) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Payment intent not found');
  }

  if (payment.status !== PaymentStatus.pending) throw notOpen();
  if (payment.expiresAt && payment.expiresAt <= new Date()) {
    await expireIntent(payment.id);
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'This payment code has expired. Start a new payment',
      API_ERROR_CODES.INTENT_EXPIRED,
    );
  }

  const reference = normalizeReference(rawReference, payment.provider);
  if (!isValidReference(reference)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'The reference must be 6 to 40 letters and digits',
      API_ERROR_CODES.INVALID_REFERENCE_FORMAT,
    );
  }

  const attemptId = await reserveAttempt(userId, payment.id, reference);

  if (await findPaymentHoldingReference(payment.provider, reference)) {
    await setOutcome(attemptId, PaymentAttemptOutcome.already_claimed);
    throw referenceUsed();
  }

  const method = METHOD_BY_PROVIDER[payment.provider];
  const result = recheck(
    await verifyManualPayment({
      method,
      reference,
      expected: {
        minAmount: formatMoney(payment.amount),
        receiver: getExpectedReceiver(method),
        notBefore: payment.createdAt,
      },
    }),
    payment,
  );

  try {
    if (result.outcome === 'verified') {
      const claimer = await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
      });
      if (payerNameMatches(result.payerName, claimer?.name)) {
        const activated = await activate(payment, reference, attemptId, result);
        await notifyPaymentResult(userId, 'pass_started');
        return { state: 'succeeded', ...activated };
      }
      // M8: the transfer is real but the bank's payer name does not match the account holder (or the
      // bank gave no name). A stolen reference would pass every other check, so do not auto-activate.
      // Route to admin review with the payer name recorded, so an admin can confirm or reject.
      const reviewNote = result.payerName
        ? `Payer name "${result.payerName}" does not match the account holder; needs manual review.`
        : 'The bank reported no payer name to match against the account holder; needs manual review.';
      const underReview = await sendToReview(payment, reference, {
        reviewNote,
        payerName: result.payerName ?? null,
      });
      await notifyPaymentResult(userId, 'under_review', reviewNote);
      return { state: 'under_review', payment: underReview };
    }
    if (result.outcome === 'provider_unavailable') {
      const underReview = await sendToReview(payment, reference);
      await notifyPaymentResult(userId, 'under_review');
      return { state: 'under_review', payment: underReview };
    }
  } catch (error) {
    // The same transfer was claimed while we were waiting, or before with its other number.
    if (
      isUniqueViolation(error, PAYMENT_INDEX.referenceClaimedOnce) ||
      (error instanceof ApiError && error.code === API_ERROR_CODES.REFERENCE_ALREADY_USED)
    ) {
      await setOutcome(attemptId, PaymentAttemptOutcome.already_claimed);
      throw referenceUsed();
    }
    throw error;
  }

  await setOutcome(attemptId, result.outcome);
  throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, refusalMessage(result, payment));
};
