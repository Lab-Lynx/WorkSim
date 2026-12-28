import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';

const txMock = {
  payment: { findUnique: vi.fn(), update: vi.fn() },
  subscription: { updateMany: vi.fn() },
};
const prismaMock = {
  webhookEvent: { create: vi.fn() },
  submission: { findFirst: vi.fn(), update: vi.fn() },
  payment: { findUnique: vi.fn() },
  $transaction: vi.fn(),
};
const applyCiResult = vi.fn();
const getCommitCiState = vi.fn();
const startOrExtendPass = vi.fn();
const loggerError = vi.fn();

vi.mock('../../src/config/db.js', () => ({ prisma: prismaMock }));
vi.mock('../../src/services/submission-pipeline.js', () => ({
  applyCiResult,
}));
vi.mock('../../src/services/github.service.js', () => ({ getCommitCiState }));
vi.mock('../../src/services/subscription.service.js', () => ({ startOrExtendPass }));

const verifyTransaction = vi.fn();
vi.mock('../../src/integrations/payments/checkout-provider.js', () => ({
  isCheckoutEnabled: () => true,
  getCheckoutProvider: () => ({ verifyTransaction }),
}));
vi.mock('../../src/utils/logger.js', () => ({
  default: { error: loggerError, warn: vi.fn(), info: vi.fn() },
}));

const { processChapaWebhook, processGitHubWebhook, logWebhookProcessingFailure } = await import(
  '../../src/services/webhook.service.js'
);

const duplicateEventError = () => {
  const error = Object.assign(new Error('duplicate webhook event'), { code: 'P2002' });
  Object.setPrototypeOf(error, Prisma.PrismaClientKnownRequestError.prototype);
  return error;
};

describe('webhook.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.webhookEvent.create.mockResolvedValue({});
    prismaMock.submission.findFirst.mockResolvedValue({
      id: 'submission-1',
      ticketId: 'ticket-1',
      ticket: { userId: 'user-1' },
    });
    prismaMock.submission.update.mockResolvedValue({});
    getCommitCiState.mockResolvedValue({ state: 'pending' });
    prismaMock.$transaction.mockImplementation(async (fn: (tx: typeof txMock) => Promise<void>) =>
      fn(txMock),
    );
    txMock.payment.findUnique.mockResolvedValue({ id: 'pay-1', userId: 'user-1', status: 'pending' });
    prismaMock.payment.findUnique.mockResolvedValue({ status: 'pending', amount: '450', currency: 'ETB' });
    verifyTransaction.mockResolvedValue({ status: 'success', amount: '450', currency: 'ETB' });
    txMock.payment.update.mockResolvedValue({});
    txMock.subscription.updateMany.mockResolvedValue({ count: 1 });
    applyCiResult.mockResolvedValue(undefined);
  });

  describe('processGitHubWebhook', () => {
    it('deduplicates an already-claimed GitHub delivery', async () => {
      prismaMock.webhookEvent.create.mockRejectedValue(duplicateEventError());

      await processGitHubWebhook(
        { action: 'completed', workflow_run: { head_sha: 'sha-1' } },
        'delivery-1',
        'workflow_run',
      );

      expect(prismaMock.submission.findFirst).not.toHaveBeenCalled();
      expect(prismaMock.submission.update).not.toHaveBeenCalled();
    });

    it('rethrows claim errors that are not duplicates', async () => {
      prismaMock.webhookEvent.create.mockRejectedValue(new Error('db down'));

      await expect(
        processGitHubWebhook({ action: 'completed' }, 'delivery-x', 'workflow_run'),
      ).rejects.toThrow('db down');
    });

    it('ignores events that are not completed workflow runs', async () => {
      await processGitHubWebhook({ action: 'completed' }, 'delivery-3', 'push');
      await processGitHubWebhook({ action: 'requested' }, 'delivery-4', 'workflow_run');

      expect(prismaMock.submission.findFirst).not.toHaveBeenCalled();
    });

    it('ignores a workflow run without head sha or repository name', async () => {
      await processGitHubWebhook(
        { action: 'completed', workflow_run: { conclusion: 'success' }, repository: { full_name: 'a/b' } },
        'delivery-5',
        'workflow_run',
      );
      await processGitHubWebhook(
        { action: 'completed', workflow_run: { head_sha: 'sha-1' } },
        'delivery-6',
        'workflow_run',
      );

      expect(prismaMock.submission.findFirst).not.toHaveBeenCalled();
    });

    it('does nothing when no waiting submission matches the run', async () => {
      prismaMock.submission.findFirst.mockResolvedValue(null);

      await processGitHubWebhook(
        {
          action: 'completed',
          workflow_run: { head_sha: 'sha-1', conclusion: 'success' },
          repository: { full_name: 'Lab-Lynx/example' },
        },
        'delivery-7',
        'workflow_run',
      );

      expect(getCommitCiState).not.toHaveBeenCalled();
      expect(applyCiResult).not.toHaveBeenCalled();
    });

    it('settles as passed only once every run for the commit has passed', async () => {
      getCommitCiState.mockResolvedValue({ state: 'passed', runUrl: 'https://ci/all' });

      await processGitHubWebhook(
        {
          action: 'completed',
          workflow_run: { head_sha: 'sha-1', conclusion: 'success', html_url: 'https://ci/1' },
          repository: { full_name: 'Lab-Lynx/example' },
        },
        'delivery-2',
        'workflow_run',
      );

      // It re-reads the full CI state for the commit, not just this one run.
      expect(getCommitCiState).toHaveBeenCalledWith('user-1', 'ticket-1', 'sha-1');
      expect(applyCiResult).toHaveBeenCalledWith('submission-1', {
        passed: true,
        runUrl: 'https://ci/all',
      });
    });

    it('settles as failed when any run for the commit failed', async () => {
      getCommitCiState.mockResolvedValue({
        state: 'failed',
        runUrl: 'https://ci/tests',
        conclusion: 'failure',
      });

      await processGitHubWebhook(
        {
          action: 'completed',
          workflow_run: { head_sha: 'sha-1', conclusion: 'success', html_url: 'https://ci/1' },
          repository: { full_name: 'Lab-Lynx/example' },
        },
        'delivery-8',
        'workflow_run',
      );

      expect(applyCiResult).toHaveBeenCalledWith('submission-1', {
        passed: false,
        runUrl: 'https://ci/tests',
        conclusion: 'failure',
      });
    });

    // #730: "Checks" passing first must not send work to review while "Tests" is
    // still running. The event's own conclusion is 'success', but the commit has
    // another run in flight, so nothing settles yet.
    it('waits when another workflow for the commit is still running', async () => {
      getCommitCiState.mockResolvedValue({ state: 'pending' });

      await processGitHubWebhook(
        {
          action: 'completed',
          workflow_run: { head_sha: 'sha-1', conclusion: 'success', html_url: 'https://ci/checks' },
          repository: { full_name: 'Lab-Lynx/example' },
        },
        'delivery-9',
        'workflow_run',
      );

      expect(applyCiResult).not.toHaveBeenCalled();
    });
  });

  describe('processChapaWebhook', () => {
    it('deduplicates an already-claimed Chapa event', async () => {
      prismaMock.webhookEvent.create.mockRejectedValue(duplicateEventError());

      await processChapaWebhook({ tx_ref: 'tx-1', status: 'success' }, 'tx-1:success');

      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it('ignores a payload without a transaction reference', async () => {
      await processChapaWebhook({ status: 'success' }, 'unknown:success');

      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it('ignores a payload with an unrecognised status', async () => {
      await processChapaWebhook({ tx_ref: 'tx-1', status: 'pending' }, 'tx-1:pending');

      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it('ignores a payment that does not exist', async () => {
      txMock.payment.findUnique.mockResolvedValue(null);

      await processChapaWebhook({ tx_ref: 'tx-1', status: 'success' }, 'tx-1:success');

      expect(txMock.payment.update).not.toHaveBeenCalled();
      expect(startOrExtendPass).not.toHaveBeenCalled();
    });

    it('ignores a payment that is no longer pending', async () => {
      txMock.payment.findUnique.mockResolvedValue({ id: 'pay-1', userId: 'user-1', status: 'succeeded' });

      await processChapaWebhook({ tx_ref: 'tx-1', status: 'success' }, 'tx-1:success');

      expect(txMock.payment.update).not.toHaveBeenCalled();
    });

    it('marks the payment succeeded and starts the pass', async () => {
      await processChapaWebhook({ tx_ref: 'tx-1', status: 'success' }, 'tx-1:success');

      expect(txMock.payment.findUnique).toHaveBeenCalledWith({ where: { chapaTxRef: 'tx-1' } });
      expect(txMock.payment.update).toHaveBeenCalledWith({
        where: { id: 'pay-1' },
        data: { status: 'succeeded', paidAt: expect.any(Date) },
      });
      expect(startOrExtendPass).toHaveBeenCalledWith(txMock, 'user-1', 'pay-1', expect.any(Date));
    });

    it('reads tx_ref and status from the nested data object', async () => {
      await processChapaWebhook({ data: { tx_ref: 'tx-2', status: 'Success' } }, 'tx-2:success');

      expect(txMock.payment.findUnique).toHaveBeenCalledWith({ where: { chapaTxRef: 'tx-2' } });
      expect(startOrExtendPass).toHaveBeenCalled();
    });

    it('treats the charge.success event as a success', async () => {
      await processChapaWebhook({ tx_ref: 'tx-3', event: 'charge.success' }, 'tx-3:charge.success');

      expect(startOrExtendPass).toHaveBeenCalled();
    });

    it('marks the payment failed and moves the active subscription to past due', async () => {
      await processChapaWebhook({ tx_ref: 'tx-1', status: 'failed' }, 'tx-1:failed');

      expect(txMock.payment.update).toHaveBeenCalledWith({
        where: { id: 'pay-1' },
        data: { status: 'failed' },
      });
      expect(txMock.subscription.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', status: 'active' },
        data: { status: 'past_due' },
      });
      expect(startOrExtendPass).not.toHaveBeenCalled();
    });

    it('treats the charge.failed event as a failure', async () => {
      await processChapaWebhook({ tx_ref: 'tx-4', event: 'charge.failed' }, 'tx-4:charge.failed');

      expect(txMock.subscription.updateMany).toHaveBeenCalled();
    });
  });

  describe('logWebhookProcessingFailure', () => {
    it('logs the provider and error', () => {
      const error = new Error('boom');

      logWebhookProcessingFailure('chapa', error);

      expect(loggerError).toHaveBeenCalledWith(
        { provider: 'chapa', err: error },
        'Webhook processing failed',
      );
    });
  });
});
