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

describe('verifyIntent payer-name binding (M8)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    paymentFindFirst.mockResolvedValue({ ...basePayment });
    paymentAttemptFindMany.mockResolvedValue([]);
    paymentAttemptCreate.mockResolvedValue({ id: 'attempt-1' });
    paymentAttemptUpdate.mockResolvedValue({});
    findPaymentHoldingReference.mockResolvedValue(null);
    paymentUpdateMany.mockResolvedValue({ count: 1 });
    startOrExtendPass.mockResolvedValue({ id: 'sub-1' });
  });

  it('activates the pass when the payer name matches the account holder', async () => {
    verifyManualPayment.mockResolvedValue(verifiedWith('Abebe Kebede'));
    userFindUnique.mockResolvedValue({ name: 'Abebe Kebede' });
    paymentFindUniqueOrThrow.mockResolvedValue({ ...basePayment, status: PaymentStatus.succeeded });

    const result = await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(result.state).toBe('succeeded');
    expect(startOrExtendPass).toHaveBeenCalledTimes(1);
    expect(notifyPaymentResult).toHaveBeenCalledWith('user-1', 'pass_started');
  });

  it('still activates when one name is a token-subset of the other (middle name differs)', async () => {
    verifyManualPayment.mockResolvedValue(verifiedWith('abebe  kebede'));
    userFindUnique.mockResolvedValue({ name: 'Abebe Kebede Tessema' });
    paymentFindUniqueOrThrow.mockResolvedValue({ ...basePayment, status: PaymentStatus.succeeded });

    const result = await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(result.state).toBe('succeeded');
    expect(startOrExtendPass).toHaveBeenCalledTimes(1);
  });

  it('sends a mismatched payer name to review instead of activating', async () => {
    verifyManualPayment.mockResolvedValue(verifiedWith('Someone Else'));
    userFindUnique.mockResolvedValue({ name: 'Abebe Kebede' });
    paymentFindUniqueOrThrow.mockResolvedValue({ ...basePayment, status: PaymentStatus.under_review });

    const result = await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(result.state).toBe('under_review');
    expect(startOrExtendPass).not.toHaveBeenCalled();
    expect(paymentUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: PaymentStatus.under_review,
          payerName: 'Someone Else',
          reviewNote: expect.stringContaining('Someone Else'),
        }),
      }),
    );
    expect(notifyPaymentResult).toHaveBeenCalledWith('user-1', 'under_review', expect.any(String));
  });

  it('fails safe to review when the bank reports no payer name', async () => {
    verifyManualPayment.mockResolvedValue(verifiedWith(undefined));
    userFindUnique.mockResolvedValue({ name: 'Abebe Kebede' });
    paymentFindUniqueOrThrow.mockResolvedValue({ ...basePayment, status: PaymentStatus.under_review });

    const result = await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(result.state).toBe('under_review');
    expect(startOrExtendPass).not.toHaveBeenCalled();
    expect(notifyPaymentResult).toHaveBeenCalledWith('user-1', 'under_review', expect.any(String));
  });

  it('fails safe to review when the account holder has no name on file', async () => {
    verifyManualPayment.mockResolvedValue(verifiedWith('Abebe Kebede'));
    userFindUnique.mockResolvedValue({ name: null });
    paymentFindUniqueOrThrow.mockResolvedValue({ ...basePayment, status: PaymentStatus.under_review });

    const result = await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(result.state).toBe('under_review');
    expect(startOrExtendPass).not.toHaveBeenCalled();
  });
});
