import { PaymentProvider } from '@prisma/client';
import { env, isPaymentMethodEnabled } from '../config/env.js';
import type { ManualMethod, VerifyInput } from '../integrations/payments/manual-verifier.js';

export interface Payee {
  name: string;
  account: string;
}

export const MANUAL_METHODS: ManualMethod[] = ['cbe', 'telebirr'];
export const PASS_CURRENCY = 'ETB';

export const PROVIDER_BY_METHOD = {
  cbe: PaymentProvider.manual_cbe,
  telebirr: PaymentProvider.manual_telebirr,
} as const;

export const METHOD_BY_PROVIDER = {
  [PaymentProvider.manual_cbe]: 'cbe',
  [PaymentProvider.manual_telebirr]: 'telebirr',
} as const;

/** Where the user must send the money: a CBE account number or a Telebirr phone number. */
export const getPayee = (method: ManualMethod): Payee | null => {
  const [name, account] =
    method === 'cbe'
      ? [env.PAYMENT_CBE_ACCOUNT_NAME, env.PAYMENT_CBE_ACCOUNT_NUMBER]
      : [env.PAYMENT_TELEBIRR_NAME, env.PAYMENT_TELEBIRR_NUMBER];
  return name && account ? { name, account } : null;
};

/** The same payee, in the shape the verifier compares with. */
export const getExpectedReceiver = (method: ManualMethod): VerifyInput['expected']['receiver'] => {
  const payee = getPayee(method);
  if (!payee) return {};
  return method === 'cbe'
    ? { account: payee.account, name: payee.name }
    : { phone: payee.account, name: payee.name };
};

/** A method can be used only when its account and the pass price are both set. */
export const isManualMethodOpen = (method: ManualMethod): boolean =>
  env.PASS_PRICE_ETB !== undefined && isPaymentMethodEnabled(env, method);
