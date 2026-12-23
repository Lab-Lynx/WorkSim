import type { PaymentDetail, PaymentWithUser } from '../services/payment-review.service.js';
import { formatMoney } from './payment.serializer.js';

/** EP-41 item. Admins see the full reference, because they compare it with the bank statement. */
export const serializeAdminPayment = (payment: PaymentWithUser) => ({
  id: payment.id,
  user: { id: payment.user.id, name: payment.user.name, email: payment.user.email },
  provider: payment.provider,
  amount: formatMoney(payment.amount),
  currency: payment.currency,
  status: payment.status,
  reference: payment.externalRef,
  createdAt: payment.createdAt,
});

/** EP-42 */
export const serializeAdminPaymentDetail = (payment: PaymentDetail) => ({
  ...serializeAdminPayment(payment),
  intentCode: payment.intentCode,
  expiresAt: payment.expiresAt,
  paidAt: payment.paidAt,
  verifiedAt: payment.verifiedAt,
  payerName: payment.payerName,
  overpaidBy: payment.overpaidBy === null ? null : formatMoney(payment.overpaidBy),
  reviewedById: payment.reviewedById,
  reviewedAt: payment.reviewedAt,
  reviewNote: payment.reviewNote,
  attempts: payment.attempts.map(({ id, reference, outcome, createdAt }) => ({
    id,
    reference,
    outcome,
    createdAt,
  })),
});
