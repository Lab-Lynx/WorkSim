import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentProvider, PaymentStatus, Prisma } from '@prisma/client';

// Mocked prisma surface. `tx` is handed to every prisma.$transaction callback (reserveAttempt and
// activate), and the same mocks back the top-level prisma calls used by sendToReview.
const paymentFindFirst = vi.fn();
const paymentUpdateMany = vi.fn();
const paymentFindUniqueOrThrow = vi.fn();
const userFindUnique = vi.fn();
const paymentAttemptFindMany = vi.fn();
const paymentAttemptCreate = vi.fn();
const paymentAttemptUpdate = vi.fn();

const tx = {
  $queryRaw: vi.fn(),
  paymentAttempt: {
    findMany: paymentAttemptFindMany,
    create: paymentAttemptCreate,
    update: paymentAttemptUpdate,
  },
  payment: { updateMany: paymentUpdateMany, findUniqueOrThrow: paymentFindUniqueOrThrow },
};

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    $transaction: (cb: (client: typeof tx) => unknown) => cb(tx),
    payment: {
      findFirst: paymentFindFirst,
      updateMany: paymentUpdateMany,
      findUniqueOrThrow: paymentFindUniqueOrThrow,
    },
    paymentAttempt: { update: paymentAttemptUpdate },
    user: { findUnique: userFindUnique },
  },
}));

const verifyManualPayment = vi.fn();
vi.mock('../../src/integrations/payments/verifier-runner.js', () => ({ verifyManualPayment }));

const findPaymentHoldingReference = vi.fn();
vi.mock('../../src/services/payment-lookup.service.js', () => ({
  findPaymentHoldingReference,
  isUniqueViolation: () => false,
  isValidReference: () => true,
  normalizeReference: (ref: string) => ref,
  PAYMENT_INDEX: { referenceClaimedOnce: 'reference_claimed_once' },
}));

vi.mock('../../src/services/payment-methods.js', () => ({
  METHOD_BY_PROVIDER: {
    [PaymentProvider.manual_cbe]: 'cbe',
    [PaymentProvider.manual_telebirr]: 'telebirr',
  },
  getExpectedReceiver: () => ({ account: '1000123456', name: 'WorkSim' }),
}));

const startOrExtendPass = vi.fn();
vi.mock('../../src/services/subscription.service.js', () => ({
  startOrExtendPass,
  lockUser: vi.fn(),
}));

vi.mock('../../src/services/payment-intent.service.js', () => ({ expireIntent: vi.fn() }));

const notifyPaymentResult = vi.fn();
vi.mock('../../src/services/payment-notify.js', () => ({ notifyPaymentResult }));

const { verifyIntent } = await import('../../src/services/payment-verify.service.js');

const basePayment = {
  id: 'pay-1',
  userId: 'user-1',
  provider: PaymentProvider.manual_cbe,
  status: PaymentStatus.pending,
  expiresAt: null,
  amount: new Prisma.Decimal('450.00'),
  currency: 'ETB',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

const verifiedWith = (payerName: string | undefined) => ({
  outcome: 'verified' as const,
  amount: '450.00',
  paidAt: new Date('2026-02-01T00:00:00.000Z'),
  ...(payerName ? { payerName } : {}),
  references: ['FT123456789'],
});

const seedOpenIntent = (): void => {
  vi.clearAllMocks();
  paymentFindFirst.mockResolvedValue({ ...basePayment });
  paymentAttemptFindMany.mockResolvedValue([]);
  paymentAttemptCreate.mockResolvedValue({ id: 'attempt-1' });
  paymentAttemptUpdate.mockResolvedValue({});
  findPaymentHoldingReference.mockResolvedValue(null);
  paymentUpdateMany.mockResolvedValue({ count: 1 });
  startOrExtendPass.mockResolvedValue({ id: 'sub-1' });
};

describe('verifyIntent verified payments', () => {
  beforeEach(seedOpenIntent);

  it('activates the pass on a verified transfer', async () => {
    verifyManualPayment.mockResolvedValue(verifiedWith('Abebe Kebede'));
    paymentFindUniqueOrThrow.mockResolvedValue({ ...basePayment, status: PaymentStatus.succeeded });

    const result = await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(result.state).toBe('succeeded');
    expect(startOrExtendPass).toHaveBeenCalledTimes(1);
    expect(notifyPaymentResult).toHaveBeenCalledWith('user-1', 'pass_started');
  });

  it('activates even when the payer name differs (paying through a relative)', async () => {
    verifyManualPayment.mockResolvedValue(verifiedWith('Someone Else'));
    paymentFindUniqueOrThrow.mockResolvedValue({ ...basePayment, status: PaymentStatus.succeeded });

    const result = await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(result.state).toBe('succeeded');
    expect(startOrExtendPass).toHaveBeenCalledTimes(1);
    // The payer name is still recorded on the payment for the audit trail.
    expect(paymentUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ payerName: 'Someone Else' }) }),
    );
    expect(notifyPaymentResult).not.toHaveBeenCalledWith(
      'user-1',
      'under_review',
      expect.anything(),
    );
  });

  it('activates when the bank reports no payer name', async () => {
    verifyManualPayment.mockResolvedValue(verifiedWith(undefined));
    paymentFindUniqueOrThrow.mockResolvedValue({ ...basePayment, status: PaymentStatus.succeeded });

    const result = await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(result.state).toBe('succeeded');
    expect(startOrExtendPass).toHaveBeenCalledTimes(1);
  });
});

describe('verifyIntent paid before the request (too_early)', () => {
  beforeEach(seedOpenIntent);

  it('sends a payment made minutes before the request to admin review', async () => {
    // createdAt is 2026-01-01T00:00:00Z; paid 10 minutes earlier is within the grace window.
    verifyManualPayment.mockResolvedValue({
      ...verifiedWith('Abebe Kebede'),
      paidAt: new Date('2025-12-31T23:50:00.000Z'),
    });
    paymentFindUniqueOrThrow.mockResolvedValue({
      ...basePayment,
      status: PaymentStatus.under_review,
    });

    const result = await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(result.state).toBe('under_review');
    expect(startOrExtendPass).not.toHaveBeenCalled();
    expect(paymentUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: PaymentStatus.under_review,
          reviewNote: expect.stringContaining('minute'),
        }),
      }),
    );
    expect(notifyPaymentResult).toHaveBeenCalledWith('user-1', 'under_review', expect.any(String));
  });

  it('refuses a payment made well before the request', async () => {
    // Paid two hours earlier is beyond the grace window: a clearly older receipt.
    verifyManualPayment.mockResolvedValue({
      ...verifiedWith('Abebe Kebede'),
      paidAt: new Date('2025-12-31T22:00:00.000Z'),
    });

    await expect(verifyIntent('user-1', 'pay-1', 'FT123456789')).rejects.toThrow(
      'This payment was made before you started here',
    );
    expect(startOrExtendPass).not.toHaveBeenCalled();
    expect(paymentUpdateMany).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: PaymentStatus.under_review }),
      }),
    );
  });
});
