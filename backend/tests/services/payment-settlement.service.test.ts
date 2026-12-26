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

const { settleChapaPayment } = await import('../../src/services/payment-settlement.service.js');

const pendingPayment = {
  id: 'pay-1',
  userId: 'user-1',
  chapaTxRef: 'chapa-tx-1',
  status: PaymentStatus.pending,
  amount: '450',
  currency: 'ETB',
};

describe('settleChapaPayment re-verification (L4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.PAYMENT_CHAPA_ENABLED = true;
    paymentFindUnique.mockResolvedValue({ ...pendingPayment });
    startOrExtendPass.mockResolvedValue({ id: 'sub-1' });
  });

  it('grants the pass when Chapa confirms the full amount and currency', async () => {
    verifyTransaction.mockResolvedValue({ status: 'success', amount: '450', currency: 'ETB' });

    await settleChapaPayment('chapa-tx-1', 'succeeded');

    expect(verifyTransaction).toHaveBeenCalledWith('chapa-tx-1');
    expect(paymentUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: PaymentStatus.succeeded }) }),
    );
    expect(startOrExtendPass).toHaveBeenCalledTimes(1);
  });

  it('does not grant the pass when the paid amount is below the price', async () => {
    verifyTransaction.mockResolvedValue({ status: 'success', amount: '10', currency: 'ETB' });

    await settleChapaPayment('chapa-tx-1', 'succeeded');

    expect(paymentUpdate).not.toHaveBeenCalled();
    expect(startOrExtendPass).not.toHaveBeenCalled();
  });

  it('does not grant the pass when the currency does not match', async () => {
    verifyTransaction.mockResolvedValue({ status: 'success', amount: '450', currency: 'USD' });

    await settleChapaPayment('chapa-tx-1', 'succeeded');

    expect(paymentUpdate).not.toHaveBeenCalled();
    expect(startOrExtendPass).not.toHaveBeenCalled();
  });

  it('does not grant the pass when Chapa does not itself report success', async () => {
    verifyTransaction.mockResolvedValue({ status: 'pending' });

    await settleChapaPayment('chapa-tx-1', 'succeeded');

    expect(paymentUpdate).not.toHaveBeenCalled();
    expect(startOrExtendPass).not.toHaveBeenCalled();
  });

  it('fails closed when the re-verification call errors', async () => {
    verifyTransaction.mockRejectedValue(new Error('Chapa down'));

    await settleChapaPayment('chapa-tx-1', 'succeeded');

    expect(paymentUpdate).not.toHaveBeenCalled();
    expect(startOrExtendPass).not.toHaveBeenCalled();
  });

  it('fails a payment without re-verifying the amount', async () => {
    await settleChapaPayment('chapa-tx-1', 'failed');

    expect(verifyTransaction).not.toHaveBeenCalled();
    expect(paymentUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: PaymentStatus.failed }) }),
    );
    expect(subscriptionUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: SubscriptionStatus.past_due }),
      }),
    );
  });
});
