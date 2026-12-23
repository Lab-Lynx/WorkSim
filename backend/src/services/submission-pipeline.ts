import { prisma } from '../config/db.js';
import { SubmissionStatus, TicketStatus } from '@prisma/client';
import { evaluateSubmission } from './evaluation.service.js';
import logger from '../utils/logger.js';

export type CiResult =
  | { passed: true; runUrl: string | null }
  | { passed: false; runUrl: string | null; conclusion: string };

/**
 * Record a finished CI run on a submission, then evaluate it if CI passed. The webhook and our own
 * check can bring the same result at the same moment. Only the first one counts, so the student's
 * work is evaluated once.
 */
export const applyCiResult = async (submissionId: string, result: CiResult): Promise<void> => {
  const { count } = await prisma.submission.updateMany({
    where: { id: submissionId, status: SubmissionStatus.awaiting_ci },
    data: result.passed
      ? { status: SubmissionStatus.evaluating, ciPassed: true, ciRunUrl: result.runUrl }
      : {
          status: SubmissionStatus.failed,
          ciPassed: false,
          ciRunUrl: result.runUrl,
          failureReason: `GitHub Actions completed with conclusion: ${result.conclusion}`,
        },
  });
  if (count === 1 && result.passed) await startSubmissionPipeline(submissionId);
};

/**
 * Kick CI/evaluator work after submit, retry, or CI webhook.
 */
export const startSubmissionPipeline = async (submissionId: string): Promise<void> => {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
  });
  if (!submission) return;

  if (submission.status === SubmissionStatus.evaluating && submission.ciPassed) {
    try {
      await evaluateSubmission(submissionId);
      await prisma.submission.update({
        where: { id: submissionId },
        data: { status: SubmissionStatus.completed },
      });
      if (submission.attempt === 2) {
        await prisma.ticket.update({
          where: { id: submission.ticketId },
          data: {
            status: TicketStatus.done,
            completedAt: new Date(),
          },
        });
      }
    } catch (err) {
      logger.error({ err, submissionId }, 'Submission evaluation pipeline failed');
      await prisma.submission.update({
        where: { id: submissionId },
        data: {
          status: SubmissionStatus.failed,
          failureReason: err instanceof Error ? err.message : 'Evaluation failed',
        },
      });
    }
  }
};
