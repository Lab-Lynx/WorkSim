import { Prisma, SubmissionStatus, WebhookProvider } from '@prisma/client';
import { prisma } from '../config/db.js';
import logger from '../utils/logger.js';
import { applyCiResult } from './submission-pipeline.js';
import { getCommitCiState } from './github.service.js';
import { chapaConfirmsPaidInFull, settleChapaPayment } from './payment-settlement.service.js';

type ChapaPayload = {
  event?: string;
  status?: string;
  tx_ref?: string;
  data?: { status?: string; tx_ref?: string };
};

type GitHubPayload = {
  action?: string;
  workflow_run?: { id?: number; head_sha?: string; conclusion?: string; html_url?: string };
  repository?: { full_name?: string };
};

const claimEvent = async (provider: WebhookProvider, eventKey: string): Promise<boolean> => {
  try {
    await prisma.webhookEvent.create({ data: { provider, eventKey } });
    return true;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return false;
    }
    throw error;
  }
};

export const processChapaWebhook = async (payload: ChapaPayload, eventKey: string): Promise<void> => {
  if (!(await claimEvent(WebhookProvider.chapa, eventKey))) return;

  const txRef = payload.tx_ref ?? payload.data?.tx_ref;
  const status = (payload.status ?? payload.data?.status ?? '').toLowerCase();
  if (!txRef) return;

  const succeeded = status === 'success' || status === 'succeeded' || payload.event === 'charge.success';
  const failed = status === 'failed' || status === 'failure' || payload.event === 'charge.failed';
  if (!succeeded && !failed) return;

  if (succeeded) {
    // A webhook body is untrusted and carries no reliable amount. Re-verify with Chapa before
    // granting; if it cannot be confirmed, leave the payment pending for a later poll.
    if (await chapaConfirmsPaidInFull(txRef)) {
      await settleChapaPayment(txRef, 'succeeded');
    }
    return;
  }

  await settleChapaPayment(txRef, 'failed');
};

export const processGitHubWebhook = async (
  payload: GitHubPayload,
  deliveryId: string,
  eventType: string,
): Promise<void> => {
  if (!(await claimEvent(WebhookProvider.github, deliveryId))) return;
  if (eventType !== 'workflow_run' || payload.action !== 'completed') return;

  const run = payload.workflow_run;
  const fullName = payload.repository?.full_name;
  if (!run?.head_sha || !fullName) return;

  const submission = await prisma.submission.findFirst({
    where: {
      headSha: run.head_sha,
      ticket: { starterRepo: { fullName } },
      status: { in: [SubmissionStatus.awaiting_ci, SubmissionStatus.evaluating] },
    },
    select: { id: true, ticketId: true, ticket: { select: { userId: true } } },
  });
  if (!submission) return;

  // A commit can trigger more than one workflow — the React starter runs "Checks"
  // and "Tests" as two separate workflows, so GitHub sends a separate
  // workflow_run event for each. We must not settle on this one event's result:
  // passing on the first to finish would send work to review even if the other
  // workflow fails a moment later (#730). Re-read every run for the commit and
  // settle only once they have all finished.
  const ci = await getCommitCiState(submission.ticket.userId, submission.ticketId, run.head_sha);
  if (ci.state === 'passed') {
    await applyCiResult(submission.id, { passed: true, runUrl: ci.runUrl });
  } else if (ci.state === 'failed') {
    await applyCiResult(submission.id, {
      passed: false,
      runUrl: ci.runUrl,
      conclusion: ci.conclusion,
    });
  }
  // 'pending' or 'none': another workflow is still running, or GitHub has not
  // listed the runs yet. Wait for the next completed event. If a webhook is
  // lost, the submission view re-checks CI as a fallback.
};

export const logWebhookProcessingFailure = (provider: string, error: unknown): void => {
  logger.error({ provider, err: error }, 'Webhook processing failed');
};
