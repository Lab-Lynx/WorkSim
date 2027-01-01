import {
  PaymentStatus,
  type PayeeAccount,
  type Payment,
  type PaymentAttempt,
  type Prisma,
} from '@prisma/client';
import { prisma } from '../config/db.js';
import { HTTP_STATUS } from '../constants/index.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import { AUDIT_ACTIONS, writeAuditLog, type AuditLogDbClient } from './audit.service.js';
import { notifyPaymentResult } from './payment-notify.js';
import { startOrExtendPass } from './subscription.service.js';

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
