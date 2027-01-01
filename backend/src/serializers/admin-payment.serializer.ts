import type { PayeeAccount } from '@prisma/client';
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

/** The account this payment was told to be sent to. Null for a payment opened before they existed. */
export const serializePayeeAccountSummary = (account: PayeeAccount | null) =>
  account === null
    ? null
    : {
        provider: account.provider,
        kind: account.kind,
        value: account.value,
        holderName: account.holderName,
        label: account.label,
      };

/** EP-42. Every attempt carries what the verifier reported, so a reviewer decides on facts. */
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
  payeeAccount: serializePayeeAccountSummary(payment.payeeAccount),
  attempts: payment.attempts.map((attempt) => ({
    id: attempt.id,
    reference: attempt.reference,
    outcome: attempt.outcome,
    createdAt: attempt.createdAt,
    amountFound: attempt.amountFound === null ? null : formatMoney(attempt.amountFound),
    receiverMatch: attempt.receiverMatch,
    paidAt: attempt.paidAt,
    providerRef: attempt.providerRef,
    confirmedBefore: attempt.confirmedBefore,
  })),
});
