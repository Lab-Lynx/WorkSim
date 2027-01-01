import type { ManualMethod } from '../integrations/payments/manual-verifier.js';
import { envAccount, toAccountView, toPayee } from '../services/payee-account.service.js';
import type { IntentWithPayee } from '../services/payment-intent.service.js';
import {
  isManualProvider,
  METHOD_BY_PROVIDER,
  type ManualProvider,
  type Payee,
} from '../services/payment-methods.js';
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
export const serializePaymentIntent = (payment: IntentWithPayee): SerializedPaymentIntent => {
  if (!isManualProvider(payment.provider)) {
    throw new Error('A Chapa payment is not a payment intent');
  }
  const method = METHOD_BY_PROVIDER[payment.provider as ManualProvider];
  const account = payment.payeeAccount ? toAccountView(payment.payeeAccount) : envAccount(method);
  return {
    id: payment.id,
    code: payment.intentCode,
    method,
    amount: formatMoney(payment.amount),
    currency: payment.currency,
    status: payment.status,
    expiresAt: payment.expiresAt,
    payee: toPayee(account),
  };
};
