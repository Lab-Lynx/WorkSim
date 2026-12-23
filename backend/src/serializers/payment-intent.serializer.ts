import { PaymentProvider, type Payment } from '@prisma/client';
import { getPayee, METHOD_BY_PROVIDER, type Payee } from '../services/payment-methods.js';
import type { ManualMethod } from '../integrations/payments/manual-verifier.js';
import { formatMoney } from './payment.serializer.js';

export interface SerializedPaymentIntent {
  id: string;
  code: string | null;
  method: ManualMethod;
  amount: string;
  currency: string;
  status: string;
  expiresAt: Date | null;
  payee: Payee | null;
}

/** Public PaymentIntent (Doc 14 §14.8). Fields are listed one by one, so nothing private slips out. */
export const serializePaymentIntent = (payment: Payment): SerializedPaymentIntent => {
  if (payment.provider === PaymentProvider.chapa) {
    throw new Error('A Chapa payment is not a payment intent');
  }
  const method = METHOD_BY_PROVIDER[payment.provider];
  return {
    id: payment.id,
    code: payment.intentCode,
    method,
    amount: formatMoney(payment.amount),
    currency: payment.currency,
    status: payment.status,
    expiresAt: payment.expiresAt,
    payee: getPayee(method),
  };
};
