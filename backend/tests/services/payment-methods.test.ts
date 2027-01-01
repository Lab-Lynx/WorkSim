import { describe, expect, it } from 'vitest';
import { PayeeAccountKind, PaymentProvider } from '@prisma/client';
import { MANUAL_METHODS } from '../../src/integrations/payments/manual-verifier.js';
import {
  isManualProvider,
  MANUAL_PROVIDERS,
  METHOD_BY_PROVIDER,
  PROVIDER_BY_METHOD,
  receiverKindOf,
} from '../../src/services/payment-methods.js';

/** The nine banks and wallets a user can pay by hand (Doc 14 §14.10). */
const EXPECTED = [
  'cbe',
  'telebirr',
  'mpesa',
  'dashen',
  'boa',
  'cbebirr',
  'awash',
  'siinqee',
  'kaafiebirr',
] as const;

describe('manual payment methods', () => {
  it('offers exactly the nine banks and wallets', () => {
    expect([...MANUAL_METHODS]).toEqual([...EXPECTED]);
  });

  it.each(EXPECTED)('maps %s to a provider and back', (method) => {
    const provider = PROVIDER_BY_METHOD[method];
    expect(provider).toBe(`manual_${method}`);
    expect(METHOD_BY_PROVIDER[provider]).toBe(method);
  });

  it('gives every method its own provider', () => {
    expect(new Set(MANUAL_PROVIDERS).size).toBe(MANUAL_METHODS.length);
  });

  it('knows the wallets are addressed by phone and the banks by account number', () => {
    const byKind = (kind: PayeeAccountKind) =>
      MANUAL_METHODS.filter((method) => receiverKindOf(method) === kind);
    expect(byKind(PayeeAccountKind.phone)).toEqual(['telebirr', 'mpesa', 'cbebirr', 'kaafiebirr']);
    expect(byKind(PayeeAccountKind.account)).toEqual(['cbe', 'dashen', 'boa', 'awash', 'siinqee']);
  });

  it('does not treat Chapa as a bank a user transfers to', () => {
    expect(isManualProvider(PaymentProvider.chapa)).toBe(false);
    expect(isManualProvider(PaymentProvider.manual_kaafiebirr)).toBe(true);
  });
});
