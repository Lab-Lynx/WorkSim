import { Prisma, type PaymentProvider, type PaymentStatus } from '@prisma/client';

export interface PaymentDbRecord {
  id: string;
  amount: Prisma.Decimal | number | string;
  currency: string;
  status: PaymentStatus | string;
  provider: PaymentProvider | string;
  paidAt: Date | string | null;
  createdAt: Date | string;
  reviewNote?: string | null;
  [key: string]: unknown;
}

export interface SerializedPayment {
  id: string;
  amount: string;
  currency: string;
  status: PaymentStatus | string;
  provider: PaymentProvider | string;
  paidAt: Date | string | null;
  createdAt: Date | string;
  /**
   * The reviewer's reason, exposed ONLY on a rejected payment so a turned-down payer is never left
   * guessing and can dispute. Never present on any other status, so an internal note on an approved
   * payment cannot leak.
   */
  reviewNote?: string | null;
}

export type SerializePaymentInput = PaymentDbRecord;

/** Money leaves the API as a string with two decimals ("450.00"), never as a float. */
export const formatMoney = (amount: Prisma.Decimal | number | string): string =>
  new Prisma.Decimal(amount).toFixed(2);

/**
 * Public payment shape (Doc 14 §14.8). Fields are listed one by one on purpose: references, intent
 * codes, payer name and provider transaction IDs must never reach the client. The one review field
 * that does is `reviewNote`, and only on a rejected payment, so the payer learns why and can dispute.
 */
export function serializePayment(payment: PaymentDbRecord): SerializedPayment {
  const base: SerializedPayment = {
    id: payment.id,
    amount: formatMoney(payment.amount),
    currency: payment.currency,
    status: payment.status,
    provider: payment.provider,
    paidAt: payment.paidAt,
    createdAt: payment.createdAt,
  };
  // A rejection must never be a dead end: the reason travels to the payer. No other status carries it.
  if (payment.status === 'rejected') {
    base.reviewNote = payment.reviewNote ?? null;
  }
  return base;
}
