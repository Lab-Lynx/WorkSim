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
  isManualProvider: (provider: string) => provider !== PaymentProvider.chapa,
}));

const envAccount = vi.fn();
vi.mock('../../src/services/payee-account.service.js', async () => {
  const real = await vi.importActual<typeof import('../../src/services/payee-account.service.js')>(
    '../../src/services/payee-account.service.js',
  );
  return { ...real, envAccount };
});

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

const dbAccount = {
  id: 'acct-1',
  provider: PaymentProvider.manual_cbe,
  kind: 'account' as const,
  value: '1000123456',
  holderName: 'WorkSim CBE',
  label: 'Main',
  enabled: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

const seedOpenIntent = (): void => {
  vi.clearAllMocks();
  envAccount.mockReturnValue(null);
  paymentFindFirst.mockResolvedValue({ ...basePayment, payeeAccount: dbAccount });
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

describe('verifyIntent: which account the transfer had to reach', () => {
  beforeEach(seedOpenIntent);

  it('checks against the account the payment was opened with', async () => {
    verifyManualPayment.mockResolvedValue(verifiedWith('Abebe Kebede'));
    paymentFindUniqueOrThrow.mockResolvedValue({ ...basePayment, status: PaymentStatus.succeeded });

    await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(verifyManualPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        expected: expect.objectContaining({
          receiver: { kind: 'account', value: '1000123456', name: 'WorkSim CBE' },
        }),
      }),
    );
  });

  it('falls back to the environment account for a payment opened before accounts had rows', async () => {
    paymentFindFirst.mockResolvedValue({ ...basePayment, payeeAccount: null });
    envAccount.mockReturnValue({
      id: null,
      provider: PaymentProvider.manual_cbe,
      kind: 'account',
      value: '9999999999',
      holderName: 'Legacy Env',
      label: null,
    });
    verifyManualPayment.mockResolvedValue(verifiedWith('Abebe Kebede'));
    paymentFindUniqueOrThrow.mockResolvedValue({ ...basePayment, status: PaymentStatus.succeeded });

    await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(verifyManualPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        expected: expect.objectContaining({
          receiver: { kind: 'account', value: '9999999999', name: 'Legacy Env' },
        }),
      }),
    );
  });

  it('asks with no receiver when neither a row nor the environment has one', async () => {
    paymentFindFirst.mockResolvedValue({ ...basePayment, payeeAccount: null });
    verifyManualPayment.mockResolvedValue({ outcome: 'provider_unavailable' });
    paymentFindUniqueOrThrow.mockResolvedValue({
      ...basePayment,
      status: PaymentStatus.under_review,
    });

    await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(verifyManualPayment).toHaveBeenCalledWith(
      expect.objectContaining({ expected: expect.objectContaining({ receiver: null }) }),
    );
  });
});

describe('verifyIntent: what the attempt row keeps (DR-15)', () => {
  beforeEach(seedOpenIntent);

  const attemptData = () => {
    const calls = paymentAttemptUpdate.mock.calls;
    const call = calls[calls.length - 1]?.[0] as { data: Record<string, unknown> } | undefined;
    return call?.data ?? {};
  };

  it('saves the amount, time, receipt number and receiver of a verified transfer', async () => {
    verifyManualPayment.mockResolvedValue({
      ...verifiedWith('Abebe Kebede'),
      evidence: { confirmedBefore: false, providerRef: 'FT123456789' },
    });
    paymentFindUniqueOrThrow.mockResolvedValue({ ...basePayment, status: PaymentStatus.succeeded });

    await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(attemptData()).toMatchObject({
      outcome: 'verified',
      receiverMatch: 'matched',
      paidAt: new Date('2026-02-01T00:00:00.000Z'),
      providerRef: 'FT123456789',
      confirmedBefore: false,
    });
    expect(String(attemptData().amountFound)).toBe('450');
    expect(attemptData().rawResult).toMatchObject({ outcome: 'verified', amount: '450.00' });
  });

  it('saves what the verifier found on a refused transfer', async () => {
    verifyManualPayment.mockResolvedValue({
      outcome: 'amount_too_low',
      foundAmount: '100.00',
      evidence: { providerRef: 'FT000111222', paidAt: new Date('2026-02-01T00:00:00.000Z') },
    });

    await expect(verifyIntent('user-1', 'pay-1', 'FT123456789')).rejects.toThrow();

    expect(attemptData()).toMatchObject({
      outcome: 'amount_too_low',
      receiverMatch: 'matched',
      providerRef: 'FT000111222',
      paidAt: new Date('2026-02-01T00:00:00.000Z'),
    });
    expect(String(attemptData().amountFound)).toBe('100');
  });

  it('saves an unclear receiver as ambiguous when the answer went to review', async () => {
    verifyManualPayment.mockResolvedValue({
      outcome: 'provider_unavailable',
      evidence: { receiverMatch: 'ambiguous', amountFound: '450.00' },
    });
    paymentFindUniqueOrThrow.mockResolvedValue({
      ...basePayment,
      status: PaymentStatus.under_review,
    });

    await verifyIntent('user-1', 'pay-1', 'FT123456789');

    expect(attemptData()).toMatchObject({
      outcome: 'provider_unavailable',
      receiverMatch: 'ambiguous',
    });
  });

  it('records a transfer that reached another account as a mismatch', async () => {
    verifyManualPayment.mockResolvedValue({ outcome: 'wrong_receiver' });

    await expect(verifyIntent('user-1', 'pay-1', 'FT123456789')).rejects.toThrow(
      'This payment was sent to a different account',
    );

    expect(attemptData()).toMatchObject({
      outcome: 'wrong_receiver',
      receiverMatch: 'mismatch',
      amountFound: null,
      providerRef: null,
    });
  });

  it('leaves the detail empty when the reference was already used before we asked', async () => {
    findPaymentHoldingReference.mockResolvedValue({ id: 'other' });

    await expect(verifyIntent('user-1', 'pay-1', 'FT123456789')).rejects.toThrow(
      'This transaction reference was already used',
    );

    expect(attemptData()).toEqual({ outcome: 'already_claimed' });
    expect(verifyManualPayment).not.toHaveBeenCalled();
  });
});
