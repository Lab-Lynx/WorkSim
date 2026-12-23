import { Prisma, type PaymentProvider, type PaymentStatus } from '@prisma/client';

export interface PaymentDbRecord {
  id: string;
  amount: Prisma.Decimal | number | string;
  currency: string;
  status: PaymentStatus | string;
  provider: PaymentProvider | string;
  paidAt: Date | string | null;
  createdAt: Date | string;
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
}

export type SerializePaymentInput = PaymentDbRecord;

/** Money leaves the API as a string with two decimals ("450.00"), never as a float. */
export const formatMoney = (amount: Prisma.Decimal | number | string): string =>
  new Prisma.Decimal(amount).toFixed(2);

/**
 * Public payment shape (Doc 14 §14.8). Fields are listed one by one on purpose: references, intent
 * codes, payer name, provider transaction IDs and review fields must never reach the client.
 */
export function serializePayment(payment: PaymentDbRecord): SerializedPayment {
  return {
    id: payment.id,
    amount: formatMoney(payment.amount),
    currency: payment.currency,
    status: payment.status,
    provider: payment.provider,
    paidAt: payment.paidAt,
    createdAt: payment.createdAt,
  };
}
