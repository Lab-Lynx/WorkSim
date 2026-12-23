import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Prisma, type Payment } from '@prisma/client';
import { env } from '../../src/config/env.js';
import { serializePaymentIntent } from '../../src/serializers/payment-intent.serializer.js';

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
} as unknown as Payment;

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

  it('refuses a Chapa payment', () => {
    expect(() => serializePaymentIntent({ ...row, provider: 'chapa' })).toThrow();
  });
});
