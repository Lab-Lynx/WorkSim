import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Prisma, type PayeeAccount } from '@prisma/client';
import { env } from '../../src/config/env.js';
import { serializePaymentIntent } from '../../src/serializers/payment-intent.serializer.js';
import type { IntentWithPayee } from '../../src/services/payment-intent.service.js';

const row = {
  id: 'p1',
  userId: 'secret-user',
  provider: 'manual_telebirr',
  intentCode: 'WS-7K2M9Q',
  amount: new Prisma.Decimal('450'),
  currency: 'ETB',
  status: 'pending',
  expiresAt: new Date('2026-11-03T00:00:00Z'),
  externalRef: 'SECRETREF',
  payerName: 'Secret Payer',
  reviewNote: 'secret note',
  payeeAccountId: null,
  payeeAccount: null,
} as unknown as IntentWithPayee;

const account = {
  id: 'acct-1',
  provider: 'manual_telebirr',
  kind: 'phone',
  value: '0922222222',
  holderName: 'WorkSim Wallet',
  label: 'Second wallet',
  enabled: true,
} as unknown as PayeeAccount;

describe('serializePaymentIntent', () => {
  const original = { ...env };
  beforeEach(() => {
    Object.assign(env, { PAYMENT_TELEBIRR_NUMBER: '0911000000', PAYMENT_TELEBIRR_NAME: 'WorkSim' });
  });
  afterEach(() => {
    Object.assign(env, { PAYMENT_TELEBIRR_NUMBER: undefined, PAYMENT_TELEBIRR_NAME: undefined }, original);
  });

  it('returns exactly the public fields', () => {
    expect(serializePaymentIntent(row)).toEqual({
      id: 'p1',
      code: 'WS-7K2M9Q',
      method: 'telebirr',
      amount: '450.00',
      currency: 'ETB',
      status: 'pending',
      expiresAt: row.expiresAt,
      payee: { name: 'WorkSim', account: '0911000000' },
    });
  });

  it('shows the account the intent was opened with, not the environment one', () => {
    const intent = { ...row, payeeAccountId: account.id, payeeAccount: account };
    expect(serializePaymentIntent(intent).payee).toEqual({
      name: 'WorkSim Wallet',
      account: '0922222222',
    });
  });

  it('shows no payee when neither a row nor the environment has one', () => {
    Object.assign(env, { PAYMENT_TELEBIRR_NUMBER: undefined, PAYMENT_TELEBIRR_NAME: undefined });
    expect(serializePaymentIntent(row).payee).toBeNull();
  });

  it('names the method of a bank added after CBE and Telebirr', () => {
    const intent = { ...row, provider: 'manual_siinqee' } as unknown as IntentWithPayee;
    expect(serializePaymentIntent(intent).method).toBe('siinqee');
  });

  it('refuses a Chapa payment', () => {
    expect(() =>
      serializePaymentIntent({ ...row, provider: 'chapa' } as unknown as IntentWithPayee),
    ).toThrow();
  });
});
