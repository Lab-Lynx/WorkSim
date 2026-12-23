import { describe, it, expect } from 'vitest';
import { Prisma } from '@prisma/client';
import { formatMoney, serializePayment } from '../../src/serializers/payment.serializer.js';

/** A full Payment row, including every column that must stay private. */
const dbRecord = {
  id: 'pay-uuid-123',
  userId: 'user-456',
  subscriptionId: 'sub-789',
  provider: 'manual_cbe',
  chapaTxRef: 'secret-chapa-ref',
  externalRef: 'SECRETREF123',
  intentCode: 'WS-SECRET',
  amount: new Prisma.Decimal('450.00'),
  currency: 'ETB',
  status: 'succeeded',
  expiresAt: new Date('2026-02-03T00:00:00Z'),
  verifiedAt: new Date('2026-02-01T00:00:00Z'),
  payerName: 'Secret Payer',
  overpaidBy: new Prisma.Decimal('50.00'),
  reviewedById: 'admin-secret',
  reviewedAt: new Date('2026-02-01T00:00:00Z'),
  reviewNote: 'secret note',
  paidAt: new Date('2026-02-01T00:00:00Z'),
  createdAt: new Date('2026-02-01T00:00:00Z'),
};

describe('serializePayment (Doc 14 §14.8, FR-71)', () => {
  it('returns exactly the public fields', () => {
    expect(serializePayment(dbRecord)).toEqual({
      id: 'pay-uuid-123',
      amount: '450.00',
      currency: 'ETB',
      status: 'succeeded',
      provider: 'manual_cbe',
      paidAt: new Date('2026-02-01T00:00:00Z'),
      createdAt: new Date('2026-02-01T00:00:00Z'),
    });
  });

  it.each(['pending', 'succeeded', 'failed', 'under_review', 'rejected', 'expired'])(
    'keeps references, payer and review data private for status %s',
    (status) => {
      const result = serializePayment({ ...dbRecord, status });

      expect(result.status).toBe(status);
      expect(JSON.stringify(result)).not.toMatch(/secret|user-456|sub-789/i);
    },
  );
});

describe('formatMoney (TC-68)', () => {
  it.each([
    ['450.00', '450.00'],
    [new Prisma.Decimal('450'), '450.00'],
    [new Prisma.Decimal('0.1').plus('0.2'), '0.30'],
    ['9999999999.99', '9999999999.99'],
  ])('formats %s with two decimals and no rounding error', (input, expected) => {
    expect(formatMoney(input)).toBe(expected);
  });
});
