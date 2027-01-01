import { PayeeAccountKind, PaymentProvider } from '@prisma/client';
import {
  MANUAL_METHODS,
  type ManualMethod,
} from '../integrations/payments/manual-verifier.js';

export { MANUAL_METHODS };
export type { ManualMethod };

export interface Payee {
  name: string;
  account: string;
}

export const PASS_CURRENCY = 'ETB';

/**
 * Every manual method in one table: the provider row it is stored as, and how its receiving
 * account is addressed. One entry per method, so adding a bank is one line and no `if` anywhere
 * else has to learn about it.
 */
export const MANUAL_METHOD_SPECS = {
  cbe: { provider: PaymentProvider.manual_cbe, kind: PayeeAccountKind.account },
  telebirr: { provider: PaymentProvider.manual_telebirr, kind: PayeeAccountKind.phone },
  mpesa: { provider: PaymentProvider.manual_mpesa, kind: PayeeAccountKind.phone },
  dashen: { provider: PaymentProvider.manual_dashen, kind: PayeeAccountKind.account },
  boa: { provider: PaymentProvider.manual_boa, kind: PayeeAccountKind.account },
  cbebirr: { provider: PaymentProvider.manual_cbebirr, kind: PayeeAccountKind.phone },
  awash: { provider: PaymentProvider.manual_awash, kind: PayeeAccountKind.account },
  siinqee: { provider: PaymentProvider.manual_siinqee, kind: PayeeAccountKind.account },
  kaafiebirr: { provider: PaymentProvider.manual_kaafiebirr, kind: PayeeAccountKind.phone },
} as const satisfies Record<ManualMethod, { provider: PaymentProvider; kind: PayeeAccountKind }>;

type ProviderOf<M extends ManualMethod> = (typeof MANUAL_METHOD_SPECS)[M]['provider'];

export type ManualProvider = ProviderOf<ManualMethod>;

export const PROVIDER_BY_METHOD = Object.fromEntries(
  MANUAL_METHODS.map((method) => [method, MANUAL_METHOD_SPECS[method].provider]),
) as { [M in ManualMethod]: ProviderOf<M> };

export const METHOD_BY_PROVIDER: Record<ManualProvider, ManualMethod> = Object.fromEntries(
  MANUAL_METHODS.map((method) => [MANUAL_METHOD_SPECS[method].provider, method]),
) as Record<ManualProvider, ManualMethod>;

/** How this method's receiving account is addressed: an account number or a wallet phone. */
export const receiverKindOf = (method: ManualMethod): PayeeAccountKind =>
  MANUAL_METHOD_SPECS[method].kind;

/** True for every provider a user pays by hand, false for Chapa. */
export const isManualProvider = (provider: PaymentProvider): provider is ManualProvider =>
  provider in METHOD_BY_PROVIDER;

export const MANUAL_PROVIDERS: ManualProvider[] = MANUAL_METHODS.map(
  (method) => MANUAL_METHOD_SPECS[method].provider,
);
