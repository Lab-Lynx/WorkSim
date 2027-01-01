import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import { serializeAdminPaymentDetail } from '../../src/serializers/admin-payment.serializer.js';
import type { PaymentDetail } from '../../src/services/payment-review.service.js';

const CREATED_AT = new Date('2026-02-20T11:00:00.000Z');
const PAID_AT = new Date('2026-02-20T12:00:00.000Z');

const attempt = {
  id: 'att-1',
  paymentId: 'pay-1',
  userId: 'user-1',
  reference: 'FT26EXAMPLE1',
  outcome: 'verified',
  createdAt: CREATED_AT,
  amountFound: new Prisma.Decimal('450'),
  receiverMatch: 'matched',
  paidAt: PAID_AT,
  providerRef: 'FT26EXAMPLE1',
  confirmedBefore: false,
  rawResult: { outcome: 'verified' },
};

const emptyAttempt = {
  ...attempt,
  id: 'att-0',
  outcome: 'provider_unavailable',
  amountFound: null,
  receiverMatch: null,
  paidAt: null,
  providerRef: null,
  confirmedBefore: null,
  rawResult: null,
};

const detail = {
  id: 'pay-1',
  user: { id: 'user-1', name: 'Abebe', email: 'abebe@example.com' },
  provider: 'manual_boa',
  amount: new Prisma.Decimal('450'),
  currency: 'ETB',
  status: 'under_review',
  externalRef: 'FT26EXAMPLE1',
  createdAt: CREATED_AT,
  intentCode: 'WS-7K2M9Q',
  expiresAt: null,
  paidAt: PAID_AT,
  verifiedAt: null,
  payerName: 'Abebe Bikila',
  overpaidBy: null,
  reviewedById: null,
  reviewedAt: null,
  reviewNote: null,
  payeeAccount: {
    id: 'acct-1',
    provider: 'manual_boa',
    kind: 'account',
    value: '1000303997441',
    holderName: 'WorkSim BOA',
    label: 'Main',
    enabled: true,
  },
  attempts: [attempt, emptyAttempt],
} as unknown as PaymentDetail;

describe('serializeAdminPaymentDetail', () => {
  it('shows the account the money had to reach', () => {
    expect(serializeAdminPaymentDetail(detail).payeeAccount).toEqual({
      provider: 'manual_boa',
      kind: 'account',
      value: '1000303997441',
      holderName: 'WorkSim BOA',
      label: 'Main',
    });
  });

  it('is null for a payment opened before accounts had rows', () => {
    const legacy = { ...detail, payeeAccount: null } as unknown as PaymentDetail;
    expect(serializeAdminPaymentDetail(legacy).payeeAccount).toBeNull();
  });

  it('shows what the verifier reported on each attempt', () => {
    expect(serializeAdminPaymentDetail(detail).attempts[0]).toEqual({
      id: 'att-1',
      reference: 'FT26EXAMPLE1',
      outcome: 'verified',
      createdAt: CREATED_AT,
      amountFound: '450.00',
      receiverMatch: 'matched',
      paidAt: PAID_AT,
      providerRef: 'FT26EXAMPLE1',
      confirmedBefore: false,
    });
  });

  it('leaves every reported field null when the verifier never answered', () => {
    expect(serializeAdminPaymentDetail(detail).attempts[1]).toMatchObject({
      outcome: 'provider_unavailable',
      amountFound: null,
      receiverMatch: null,
      paidAt: null,
      providerRef: null,
      confirmedBefore: null,
    });
  });

  it('never sends the raw provider answer to the browser', () => {
    const [first] = serializeAdminPaymentDetail(detail).attempts;
    expect(first).not.toHaveProperty('rawResult');
  });
});
