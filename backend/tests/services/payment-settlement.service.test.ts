import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentStatus, SubscriptionStatus } from '@prisma/client';
import { env } from '../../src/config/env.js';

const paymentFindUnique = vi.fn();
const paymentUpdate = vi.fn();
const subscriptionUpdateMany = vi.fn();

const tx = {
  payment: { findUnique: paymentFindUnique, update: paymentUpdate },
  subscription: { updateMany: subscriptionUpdateMany },
};

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    $transaction: (cb: (client: typeof tx) => unknown) => cb(tx),
    payment: { findUnique: paymentFindUnique },
  },
}));

const verifyTransaction = vi.fn();
const initializePayment = vi.fn();
vi.mock('../../src/integrations/chapa.js', () => ({ verifyTransaction, initializePayment }));

const startOrExtendPass = vi.fn();
vi.mock('../../src/services/subscription.service.js', () => ({ startOrExtendPass }));

const { settleChapaPayment, chapaConfirmsPaidInFull } = await import(
  '../../src/services/payment-settlement.service.js'
);

const pendingPayment = {
  id: 'pay-1',
  userId: 'user-1',
  chapaTxRef: 'chapa-tx-1',
  status: PaymentStatus.pending,
  amount: '450',
  currency: 'ETB',
};

describe('chapaConfirmsPaidInFull (L4 re-verification)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.PAYMENT_CHAPA_ENABLED = true;
    paymentFindUnique.mockResolvedValue({ ...pendingPayment });
  });

  it('confirms when Chapa reports success with the full amount and currency', async () => {
    verifyTransaction.mockResolvedValue({ status: 'success', amount: '450', currency: 'ETB' });

    await expect(chapaConfirmsPaidInFull('chapa-tx-1')).resolves.toBe(true);
    expect(verifyTransaction).toHaveBeenCalledWith('chapa-tx-1');
  });

  it('rejects an amount below the price', async () => {
    verifyTransaction.mockResolvedValue({ status: 'success', amount: '10', currency: 'ETB' });

    await expect(chapaConfirmsPaidInFull('chapa-tx-1')).resolves.toBe(false);
  });

  it('rejects a mismatched currency', async () => {
    verifyTransaction.mockResolvedValue({ status: 'success', amount: '450', currency: 'USD' });

    await expect(chapaConfirmsPaidInFull('chapa-tx-1')).resolves.toBe(false);
  });

  it('rejects when Chapa does not itself report success', async () => {
    verifyTransaction.mockResolvedValue({ status: 'pending' });

    await expect(chapaConfirmsPaidInFull('chapa-tx-1')).resolves.toBe(false);
  });

  it('fails closed when the re-verification call errors', async () => {
    verifyTransaction.mockRejectedValue(new Error('Chapa down'));

    await expect(chapaConfirmsPaidInFull('chapa-tx-1')).resolves.toBe(false);
  });

  it('fails closed when checkout is disabled', async () => {
    env.PAYMENT_CHAPA_ENABLED = false;

    await expect(chapaConfirmsPaidInFull('chapa-tx-1')).resolves.toBe(false);
    expect(verifyTransaction).not.toHaveBeenCalled();
  });
});

describe('settleChapaPayment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    paymentFindUnique.mockResolvedValue({ ...pendingPayment });
    startOrExtendPass.mockResolvedValue({ id: 'sub-1' });
  });

  it('marks a pending payment succeeded and starts the pass without re-verifying', async () => {
    await settleChapaPayment('chapa-tx-1', 'succeeded');

    expect(paymentUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: PaymentStatus.succeeded }) }),
    );
    expect(startOrExtendPass).toHaveBeenCalledTimes(1);
    expect(verifyTransaction).not.toHaveBeenCalled();
  });

  it('marks a failed payment and moves an active pass to past_due', async () => {
    await settleChapaPayment('chapa-tx-1', 'failed');

    expect(paymentUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: PaymentStatus.failed }) }),
    );
    expect(subscriptionUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: SubscriptionStatus.past_due }),
      }),
    );
  });

  it('ignores a payment that is no longer pending', async () => {
    paymentFindUnique.mockResolvedValue({ ...pendingPayment, status: PaymentStatus.succeeded });

    await settleChapaPayment('chapa-tx-1', 'succeeded');

    expect(paymentUpdate).not.toHaveBeenCalled();
    expect(startOrExtendPass).not.toHaveBeenCalled();
  });
});
