import {
  PaymentAttemptOutcome,
  PaymentStatus,
  Prisma,
  ReceiverMatch,
  type PayeeAccount,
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
import { envAccount, toAccountView, toExpectedReceiver } from './payee-account.service.js';
import { isManualProvider, METHOD_BY_PROVIDER, type ManualProvider } from './payment-methods.js';
import { notifyPaymentResult } from './payment-notify.js';
import { lockUser, startOrExtendPass } from './subscription.service.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const PAYER_NAME_MAX = 120;
const REVIEW_NOTE_MAX = 500;
const PROVIDER_REF_MAX = 128;

/**
 * A transfer made just before the request was started is almost always a timing gap: the user paid,
 * then opened the billing page a minute later. Inside this window a `too_early` result goes to admin
 * review instead of a dead-end refusal; beyond it the receipt is clearly older than the request and
 * still refuses, so an old leaked receipt cannot be reused.
 */
const TOO_EARLY_REVIEW_WINDOW_MS = 15 * 60 * 1000;

/**
 * The intent was open when the check started. It can be closed while we wait for the provider, for
 * example when the user picks another method. The money is already sent, so the result still counts.
 */
const CLOSABLE_STATUSES: PaymentStatus[] = [PaymentStatus.pending, PaymentStatus.expired];

/** A manual payment with the account it was told to be sent to, if one was chosen. */
type PaymentWithPayee = Payment & { payeeAccount: PayeeAccount | null };

/**
 * Where this payment had to land. The account chosen when the intent was opened is the truth, even
 * if an admin has since changed or disabled it: the user saw that account and paid into it. Only a
 * payment opened before accounts moved into the database has none, and falls back to the
 * environment, which is exactly what its intent screen showed.
 */
const expectedReceiverFor = (payment: PaymentWithPayee) =>
  toExpectedReceiver(
    payment.payeeAccount
      ? toAccountView(payment.payeeAccount)
      : envAccount(METHOD_BY_PROVIDER[payment.provider as ManualProvider]),
  );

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

/**
 * What an attempt row keeps about the verifier's answer, for the admin review screen and the audit
 * trail. The outcome itself already proves part of it: a payment only gets past the receiver check
 * when the account matched, so those outcomes record `matched` without the verifier repeating it.
 * Everything the outcome cannot express comes from the evidence the verifier attached.
 */
const RECEIVER_MATCH_BY_OUTCOME: Partial<Record<VerifyResult['outcome'], ReceiverMatch>> = {
  verified: ReceiverMatch.matched,
  amount_too_low: ReceiverMatch.matched,
  too_early: ReceiverMatch.matched,
  wrong_receiver: ReceiverMatch.mismatch,
  not_found: ReceiverMatch.not_checked,
};

/** The whole answer, for the audit trail. Dates become ISO strings, as JSON has no date. */
const toRawResult = (result: VerifyResult): Prisma.InputJsonValue =>
  JSON.parse(JSON.stringify(result)) as Prisma.InputJsonValue;

const attemptDetail = (result: VerifyResult): Prisma.PaymentAttemptUncheckedUpdateInput => {
  const evidence = result.evidence ?? {};
  const amountFound =
    result.outcome === 'verified'
      ? result.amount
      : result.outcome === 'amount_too_low'
        ? result.foundAmount
        : evidence.amountFound;
  const paidAt =
    result.outcome === 'verified' || result.outcome === 'too_early'
      ? result.paidAt
      : evidence.paidAt;
  const providerRef =
    (result.outcome === 'verified' ? result.references?.[0] : undefined) ?? evidence.providerRef;
  return {
    amountFound: amountFound === undefined ? null : new Prisma.Decimal(amountFound),
    receiverMatch: RECEIVER_MATCH_BY_OUTCOME[result.outcome] ?? evidence.receiverMatch ?? null,
    paidAt: paidAt ?? null,
    providerRef: providerRef?.slice(0, PROVIDER_REF_MAX) ?? null,
    confirmedBefore: evidence.confirmedBefore ?? null,
    rawResult: toRawResult(result),
  };
};

/**
 * Saves how one attempt ended. With a result it also saves what the verifier reported; without one
 * nothing was asked, so only the outcome changes.
 */
const recordAttempt = async (
  attemptId: string,
  outcome: PaymentAttemptOutcome,
  result?: VerifyResult,
): Promise<void> => {
  await prisma.paymentAttempt.update({
    where: { id: attemptId },
    data: { outcome, ...(result ? attemptDetail(result) : {}) },
  });
};

/** The verifier already checks these. Money depends on them, so we do not rely on it alone. */
const recheck = (result: VerifyResult, payment: Payment): VerifyResult => {
  if (result.outcome !== 'verified') return result;
  const { evidence } = result;
  if (payment.amount.gt(result.amount)) {
    return { outcome: 'amount_too_low', foundAmount: result.amount, evidence };
  }
  if (result.paidAt < payment.createdAt) {
    return { outcome: 'too_early', paidAt: result.paidAt, evidence };
  }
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
      data: { outcome: PaymentAttemptOutcome.verified, ...attemptDetail(result) },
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
 * EP-67: re-run the Verify.ET check for a payment already in review, on an admin's behalf. The
 * payer path rate-limits and reserves an attempt under the payer's quota; an admin retry must not,
 * since the admin is acting, not the payer, and the check timing out once should not cost the payer
 * a try. Records an attempt for the audit trail and returns the verifier's answer; the caller
 * decides what to do with it. The reference comes from our own row, never from the request.
 */
export const recheckForReview = async (
  payment: PaymentWithPayee,
  reference: string,
): Promise<VerifyResult> => {
  const result = recheck(
    await verifyManualPayment({
      method: METHOD_BY_PROVIDER[payment.provider as ManualProvider],
      reference,
      expected: {
        minAmount: formatMoney(payment.amount),
        receiver: expectedReceiverFor(payment),
        notBefore: payment.createdAt,
      },
    }),
    payment,
  );
  // Create the row, then fill its detail with the same helper the payer path uses, so the attempt
  // carries the amount, time and receiver match the reviewer sees.
  const attempt = await prisma.paymentAttempt.create({
    data: { paymentId: payment.id, userId: payment.userId, reference, outcome: result.outcome },
  });
  await recordAttempt(attempt.id, result.outcome, result);
  return result;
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
  const payment = await prisma.payment.findFirst({
    where: { id: intentId, userId },
    include: { payeeAccount: true },
  });
  if (!payment || !isManualProvider(payment.provider)) {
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
    await recordAttempt(attemptId, PaymentAttemptOutcome.already_claimed);
    throw referenceUsed();
  }

  const method = METHOD_BY_PROVIDER[payment.provider];
  const result = recheck(
    await verifyManualPayment({
      method,
      reference,
      expected: {
        minAmount: formatMoney(payment.amount),
        receiver: expectedReceiverFor(payment),
        notBefore: payment.createdAt,
      },
    }),
    payment,
  );

  try {
    if (result.outcome === 'verified') {
      // A verified transfer (right account, amount and time) activates the pass even when the bank's
      // payer name differs from the account holder. Here people routinely pay through a relative's
      // Telebirr or CBE account, so a name mismatch is usually legitimate, and sending every one to
      // an admin is friction for almost no gain: the reference is single-use, so one transfer can
      // only ever buy one pass. The payer name is still recorded on the payment for the audit trail.
      const activated = await activate(payment, reference, attemptId, result);
      await notifyPaymentResult(userId, 'pass_started');
      return { state: 'succeeded', ...activated };
    }
    if (result.outcome === 'provider_unavailable') {
      // The row is already `provider_unavailable` from the moment it was reserved, but the verifier
      // may still have told us an amount, a time or an unclear receiver. The reviewer needs those.
      await recordAttempt(attemptId, result.outcome, result);
      const underReview = await sendToReview(payment, reference);
      await notifyPaymentResult(userId, 'under_review');
      return { state: 'under_review', payment: underReview };
    }
    if (
      result.outcome === 'too_early' &&
      payment.createdAt.getTime() - result.paidAt.getTime() <= TOO_EARLY_REVIEW_WINDOW_MS
    ) {
      // Paid within minutes before the request started: treat it as a timing gap and send it to an
      // admin, not a dead-end refusal. Beyond the window it falls through to the refusal below.
      const minutes = Math.max(
        1,
        Math.round((payment.createdAt.getTime() - result.paidAt.getTime()) / 60_000),
      );
      const reviewNote = `Paid about ${minutes} minute(s) before the request started; likely a timing gap, needs manual review.`;
      await recordAttempt(attemptId, result.outcome, result);
      const underReview = await sendToReview(payment, reference, { reviewNote });
      await notifyPaymentResult(userId, 'under_review', reviewNote);
      return { state: 'under_review', payment: underReview };
    }
  } catch (error) {
    // The same transfer was claimed while we were waiting, or before with its other number.
    if (
      isUniqueViolation(error, PAYMENT_INDEX.referenceClaimedOnce) ||
      (error instanceof ApiError && error.code === API_ERROR_CODES.REFERENCE_ALREADY_USED)
    ) {
      await recordAttempt(attemptId, PaymentAttemptOutcome.already_claimed, result);
      throw referenceUsed();
    }
    throw error;
  }

  await recordAttempt(attemptId, result.outcome, result);
  throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, refusalMessage(result, payment));
};
