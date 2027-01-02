import {
  PaymentStatus,
  Prisma,
  type PayeeAccount,
  type Payment,
  type PaymentAttempt,
} from '@prisma/client';
import { prisma } from '../config/db.js';
import { HTTP_STATUS } from '../constants/index.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import { AUDIT_ACTIONS, writeAuditLog, type AuditLogDbClient } from './audit.service.js';
import { notifyPaymentResult } from './payment-notify.js';
import { recheckForReview } from './payment-verify.service.js';
import { startOrExtendPass } from './subscription.service.js';

const PAYER_NAME_MAX = 120;

const userSummary = { select: { id: true, name: true, email: true } } as const;

export type PaymentWithUser = Prisma.PaymentGetPayload<{ include: { user: typeof userSummary } }>;
export type PaymentDetail = PaymentWithUser & {
  attempts: PaymentAttempt[];
  payeeAccount: PayeeAccount | null;
};

export interface ListPaymentsInput {
  status: PaymentStatus;
  cursor?: string;
  limit: number;
}

/** EP-41: newest first. The cursor is the ID of the last payment on the page before. */
export const listPaymentsForReview = async ({
  status,
  cursor,
  limit,
}: ListPaymentsInput): Promise<{ items: PaymentWithUser[]; nextCursor: string | null }> => {
  // One extra row tells us if there is a next page.
  const rows = await prisma.payment.findMany({
    where: { status },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { user: userSummary },
  });
  const items = rows.slice(0, limit);
  return { items, nextCursor: rows.length > limit ? (items[items.length - 1]?.id ?? null) : null };
};

/** EP-42 */
export const getPaymentDetail = async (paymentId: string): Promise<PaymentDetail> => {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      user: userSummary,
      attempts: { orderBy: { createdAt: 'desc' } },
      payeeAccount: true,
    },
  });
  if (!payment) throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Payment not found');
  return payment;
};

/** Moves a payment out of review. Only the first of two decisions wins. */
const decide = async (
  tx: Prisma.TransactionClient,
  paymentId: string,
  data: Prisma.PaymentUncheckedUpdateManyInput,
): Promise<Payment> => {
  const decided = await tx.payment.updateMany({
    where: { id: paymentId, status: PaymentStatus.under_review },
    data: { ...data, reviewedAt: new Date() },
  });
  const payment = await tx.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Payment not found');
  if (decided.count !== 1) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'This payment is not waiting for a review',
      API_ERROR_CODES.ALREADY_DECIDED,
    );
  }
  return payment;
};

/** EP-43: the decision, the pass and the audit row are saved together or not at all. */
export const approvePayment = async (
  adminId: string,
  paymentId: string,
  note?: string,
): Promise<Payment> => {
  const payment = await prisma.$transaction(async (tx) => {
    const approved = await decide(tx, paymentId, {
      status: PaymentStatus.succeeded,
      paidAt: new Date(),
      reviewedById: adminId,
      reviewNote: note ?? null,
    });
    await startOrExtendPass(tx, approved.userId, approved.id);
    await writeAuditLog(
      {
        actorId: adminId,
        action: AUDIT_ACTIONS.PAYMENT_APPROVE,
        targetType: 'payment',
        targetId: paymentId,
        note,
      },
      tx as unknown as AuditLogDbClient,
    );
    return tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
  });
  await notifyPaymentResult(payment.userId, 'approved');
  return payment;
};

/** EP-44: a rejected payment no longer holds its reference, so it can be used again (DR-14). */
export const rejectPayment = async (
  adminId: string,
  paymentId: string,
  reason: string,
): Promise<Payment> => {
  const payment = await prisma.$transaction(async (tx) => {
    const rejected = await decide(tx, paymentId, {
      status: PaymentStatus.rejected,
      reviewedById: adminId,
      reviewNote: reason,
    });
    await writeAuditLog(
      {
        actorId: adminId,
        action: AUDIT_ACTIONS.PAYMENT_REJECT,
        targetType: 'payment',
        targetId: paymentId,
        note: reason,
      },
      tx as unknown as AuditLogDbClient,
    );
    return rejected;
  });
  await notifyPaymentResult(payment.userId, 'rejected', reason);
  return payment;
};

export type ReverifyResult =
  | { state: 'verified'; payment: Payment }
  | { state: 'under_review'; payment: Payment; outcome: string };

/**
 * EP-67: ask Verify.ET again for a payment that is waiting in review, on the admin's command. A
 * timed-out or unclear first check is common — the real check often finishes on their side after
 * our budget runs out — so this gives the reviewer a retry that does not depend on the payer. A
 * clear `verified` activates the pass, the same move an approval makes; any other answer leaves the
 * payment in review with the fresh outcome recorded, so the admin decides. It never rejects on its
 * own. The reference comes from our own row.
 */
export const reverifyPayment = async (
  adminId: string,
  paymentId: string,
): Promise<ReverifyResult> => {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { payeeAccount: true, attempts: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });
  if (!payment) throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Payment not found');
  if (payment.status !== PaymentStatus.under_review) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'This payment is not waiting for a review',
      API_ERROR_CODES.ALREADY_DECIDED,
    );
  }
  const reference = payment.externalRef ?? payment.attempts[0]?.reference;
  if (!reference) {
    throw new ApiError(
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      'This payment has no reference to re-check',
    );
  }

  const result = await recheckForReview(payment, reference);

  if (result.outcome !== 'verified') {
    await writeAuditLog({
      actorId: adminId,
      action: AUDIT_ACTIONS.PAYMENT_REVERIFY,
      targetType: 'payment',
      targetId: paymentId,
      note: `Re-check: ${result.outcome}`,
    });
    return { state: 'under_review', payment, outcome: result.outcome };
  }

  const overpaid = new Prisma.Decimal(result.amount).minus(payment.amount);
  const activated = await prisma.$transaction(async (tx) => {
    const approved = await decide(tx, paymentId, {
      status: PaymentStatus.succeeded,
      paidAt: result.paidAt,
      verifiedAt: new Date(),
      payerName: result.payerName?.slice(0, PAYER_NAME_MAX) ?? payment.payerName,
      overpaidBy: overpaid.gt(0) ? overpaid : null,
      reviewedById: adminId,
      reviewNote: 'Verified on re-check',
    });
    await startOrExtendPass(tx, approved.userId, approved.id);
    await writeAuditLog(
      {
        actorId: adminId,
        action: AUDIT_ACTIONS.PAYMENT_REVERIFY,
        targetType: 'payment',
        targetId: paymentId,
        note: 'Re-check: verified',
      },
      tx as unknown as AuditLogDbClient,
    );
    return tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
  });
  await notifyPaymentResult(activated.userId, 'approved');
  return { state: 'verified', payment: activated };
};
