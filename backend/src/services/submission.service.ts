import {
  Prisma,
  SubmissionStatus,
  TicketStatus,
  type Submission,
} from '@prisma/client';
import { prisma } from '../config/db.js';
import ApiError from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/index.js';
import type { SubmissionAttempt, SubmissionView } from '../types/domain.js';
import * as githubService from './github.service.js';
import { serializeSubmission } from '../serializers/submission.serializer.js';
import { applyCiResult, startSubmissionPipeline } from './submission-pipeline.js';
import {
  MAX_COMMITS_COUNT,
  MAX_COMMIT_MESSAGE_CHARS,
  MAX_PR_DESCRIPTION_CHARS,
  MAX_PR_TITLE_CHARS,
  stripControlCharacters,
} from '../lib/ai/untrusted-text.js';
import { env } from '../config/env.js';
import logger from '../utils/logger.js';

const WRONG_TICKET_STATE = 'This ticket cannot be submitted in its current state';
const WAIT_FOR_FEEDBACK =
  'Wait for feedback on your first submission before resubmitting';
const SUBMISSION_NOT_FOUND = 'Submission not found';
const ONLY_FAILED_RETRY = 'Only a failed submission can be retried';
const TICKET_NOT_FOUND = 'Ticket not found';

/** Derive pass from ticket state — client never supplies attempt (EP-30). */
export const determineSubmissionAttempt = (
  ticketStatus: TicketStatus,
): SubmissionAttempt => {
  if (ticketStatus === TicketStatus.in_progress) return 1;
  if (ticketStatus === TicketStatus.submitted_v1) return 2;
  throw new ApiError(HTTP_STATUS.CONFLICT, WRONG_TICKET_STATE);
};

const requireOwnedTicket = async (userId: string, ticketId: string) => {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, userId },
  });
  if (!ticket) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, TICKET_NOT_FOUND);
  }
  return ticket;
};

/** Anything unexpected while we read from GitHub becomes an error the user can retry. */
const readFromGitHub = async <T>(read: () => Promise<T>): Promise<T> => {
  try {
    return await read();
  } catch (err) {
    if (err instanceof ApiError) {
      if (
        err.statusCode === HTTP_STATUS.BAD_REQUEST ||
        err.statusCode === HTTP_STATUS.FORBIDDEN ||
        err.statusCode === HTTP_STATUS.CONFLICT ||
        err.statusCode === HTTP_STATUS.BAD_GATEWAY
      ) {
        throw err;
      }
    }
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, 'Could not read your pull request from GitHub, please try again');
  }
};

const readBranchState = async (userId: string, ticketId: string, branchName: string) => {
  const branchState = await readFromGitHub(() =>
    githubService.getBranchSubmissionState(userId, ticketId, branchName),
  );

  if (Buffer.byteLength(branchState.diff, 'utf8') > env.DIFF_MAX_BYTES) {
    throw new ApiError(
      HTTP_STATUS.PAYLOAD_TOO_LARGE,
      'The GitHub diff exceeds the maximum allowed size',
    );
  }
  return branchState;
};

/** The change since attempt 1 is extra context. The full diff is saved on its own. */
const MAX_ATTEMPT_DIFF_CHARS = 200_000;

/**
 * Cut student text to a size, and remove what Postgres refuses inside JSON: control characters
 * and half of an emoji.
 */
const clip = (text: string, maxChars: number): string =>
  stripControlCharacters(text)
    .slice(0, maxChars)
    .replace(/[\uD800-\uDBFF]$/, '');

/** Saved with the submission, and read by the evaluator (Doc 15 §15.6). */
export type SubmissionEvidence = {
  title: string;
  description: string;
  commits: { sha: string; message: string }[];
  /** Only on attempt 2, when it can be known. */
  attemptDiff?: string;
  capturedAt: string;
};

const captureEvidence = async (
  userId: string,
  ticketId: string,
  input: { prNumber: number; headSha: string; previousHeadSha?: string },
): Promise<SubmissionEvidence> => {
  const evidence = await readFromGitHub(() =>
    githubService.getPullRequestEvidence(userId, ticketId, input),
  );
  return {
    title: clip(evidence.title, MAX_PR_TITLE_CHARS),
    description: clip(evidence.description, MAX_PR_DESCRIPTION_CHARS),
    commits: evidence.commits
      .slice(-MAX_COMMITS_COUNT)
      .map(({ sha, message }) => ({ sha, message: clip(message, MAX_COMMIT_MESSAGE_CHARS) })),
    ...(evidence.attemptDiff
      ? { attemptDiff: clip(evidence.attemptDiff, MAX_ATTEMPT_DIFF_CHARS) }
      : {}),
    capturedAt: new Date().toISOString(),
  };
};

/**
 * The workflow_run webhook fires once, so CI that finished before the submission
 * existed would never be picked up. Check GitHub for it and settle the submission.
 */
const settleFinishedCi = async (
  userId: string,
  ticketId: string,
  submission: { id: string; headSha: string },
): Promise<boolean> => {
  const { id: submissionId, headSha } = submission;
  try {
    const ci = await githubService.getCommitCiState(userId, ticketId, headSha);
    if (ci.state === 'passed') {
      await applyCiResult(submissionId, { passed: true, runUrl: ci.runUrl });
      return true;
    }
    if (ci.state === 'failed') {
      await applyCiResult(submissionId, {
        passed: false,
        runUrl: ci.runUrl,
        conclusion: ci.conclusion,
      });
      return true;
    }
  } catch (error) {
    logger.warn(
      { submissionId, message: error instanceof Error ? error.message : 'unknown error' },
      'Could not check existing CI result; waiting for the webhook',
    );
  }
  return false;
};

const CI_CHECK_INTERVAL_MS = 60_000;
const lastCiCheck = new Map<string, number>();

/** GitHub is asked at most once a minute for each submission, because the page polls every few seconds. */
const mayCheckCi = (submissionId: string, now: number): boolean => {
  for (const [id, at] of lastCiCheck) if (now - at >= CI_CHECK_INTERVAL_MS) lastCiCheck.delete(id);
  if (lastCiCheck.has(submissionId)) return false;
  lastCiCheck.set(submissionId, now);
  return true;
};

/**
 * Helps a submission that waits too long: the CI webhook got lost, or the server stopped during the
 * evaluation. Without this the user could not retry and could not abandon the ticket. It runs when
 * the user looks at the submission, so it needs no scheduler.
 */
const recoverWaitingSubmission = async (
  userId: string,
  ticketId: string,
  row: { id: string; status: SubmissionStatus; headSha: string; updatedAt: Date },
): Promise<void> => {
  const waitsForCi = row.status === SubmissionStatus.awaiting_ci;
  if (!waitsForCi && row.status !== SubmissionStatus.evaluating) return;

  const now = Date.now();
  const waited = now - row.updatedAt.getTime();
  if (waitsForCi) {
    if (waited < CI_CHECK_INTERVAL_MS || !mayCheckCi(row.id, now)) return;
    if (await settleFinishedCi(userId, ticketId, row)) return;
  }
  if (waited < env.SUBMISSION_CI_TIMEOUT_MS) return;

  const minutes = Math.round(env.SUBMISSION_CI_TIMEOUT_MS / 60_000);
  // updatedAt is part of the condition, so a retry or a webhook at this moment wins.
  await prisma.submission.updateMany({
    where: { id: row.id, status: row.status, updatedAt: row.updatedAt },
    data: {
      status: SubmissionStatus.failed,
      failureReason: waitsForCi
        ? `GitHub sent no test result within ${minutes} minutes. Check the Actions tab of your repository, then try again`
        : `The feedback was not ready within ${minutes} minutes. Please try again`,
    },
  });
};

/**
 * Submit work on the ticket branch (EP-30 / Doc 8 submitWork).
 */
export const submitWork = async (
  userId: string,
  ticketId: string,
): Promise<Submission> => {
  await githubService.assertGitHubConnected(userId);

  const ticket = await requireOwnedTicket(userId, ticketId);

  let attempt: SubmissionAttempt;
  try {
    attempt = determineSubmissionAttempt(ticket.status);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(HTTP_STATUS.CONFLICT, WRONG_TICKET_STATE);
  }

  let previousHeadSha: string | undefined;
  if (attempt === 2) {
    const first = await prisma.submission.findUnique({
      where: { ticketId_attempt: { ticketId, attempt: 1 } },
    });
    if (!first || first.status !== SubmissionStatus.completed) {
      throw new ApiError(HTTP_STATUS.CONFLICT, WAIT_FOR_FEEDBACK);
    }
    previousHeadSha = first.headSha;
  }

  if (!ticket.branchName) {
    throw new ApiError(HTTP_STATUS.CONFLICT, WRONG_TICKET_STATE);
  }

  // Read everything from GitHub before we write anything, so a failure here saves nothing.
  const branchState = await readBranchState(userId, ticketId, ticket.branchName);
  const evidence = await captureEvidence(userId, ticketId, {
    prNumber: branchState.prNumber,
    headSha: branchState.headSha,
    previousHeadSha,
  });

  const expectedStatus =
    attempt === 1 ? TicketStatus.in_progress : TicketStatus.submitted_v1;
  const nextStatus =
    attempt === 1 ? TicketStatus.submitted_v1 : TicketStatus.resubmitted;

  try {
    const created = await prisma.$transaction(async (tx) => {
      const updated = await tx.ticket.updateMany({
        where: { id: ticketId, userId, status: expectedStatus },
        data: { status: nextStatus },
      });
      if (updated.count !== 1) {
        throw new ApiError(HTTP_STATUS.CONFLICT, WRONG_TICKET_STATE);
      }

      return tx.submission.create({
        data: {
          ticketId,
          attempt,
          status: SubmissionStatus.awaiting_ci,
          prNumber: branchState.prNumber,
          headSha: branchState.headSha,
          diff: branchState.diff,
          evidence,
        },
      });
    });

    void settleFinishedCi(userId, ticketId, created);
    return created;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new ApiError(HTTP_STATUS.CONFLICT, WRONG_TICKET_STATE);
    }
    throw err;
  }
};

/**
 * Poll / history for one attempt (EP-31).
 * Diff is omitted from the Prisma select unless includeDiff is true.
 */
export const getSubmission = async (
  userId: string,
  ticketId: string,
  attempt: SubmissionAttempt,
  includeDiff: boolean,
): Promise<SubmissionView> => {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, userId },
    select: { id: true },
  });
  if (!ticket) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, SUBMISSION_NOT_FOUND);
  }

  const waiting = await prisma.submission.findUnique({
    where: { ticketId_attempt: { ticketId, attempt } },
    select: { id: true, status: true, headSha: true, updatedAt: true },
  });
  if (waiting) await recoverWaitingSubmission(userId, ticketId, waiting);

  const row = await prisma.submission.findUnique({
    where: { ticketId_attempt: { ticketId, attempt } },
    select: {
      id: true,
      attempt: true,
      status: true,
      prNumber: true,
      headSha: true,
      ciPassed: true,
      ciRunUrl: true,
      failureReason: true,
      submittedAt: true,
      diff: includeDiff,
      evaluation: {
        select: {
          feedback: true,
          requirementsMetScore: true,
          correctnessTestsScore: true,
          codeQualityScore: true,
          problemSolvingScore: true,
          totalScore: true,
          communicationBreakdown: true,
          createdAt: true,
        },
      },
    },
  });

  if (!row) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, SUBMISSION_NOT_FOUND);
  }

  const repo = await githubService.getTicketRepo(ticketId);

  return serializeSubmission(
    {
      id: row.id,
      attempt: row.attempt as SubmissionAttempt,
      status: row.status,
      prNumber: row.prNumber,
      headSha: row.headSha,
      ciPassed: row.ciPassed,
      ciRunUrl: row.ciRunUrl,
      failureReason: row.failureReason,
      submittedAt: row.submittedAt,
      evaluation: row.evaluation,
      diff: includeDiff ? (row as { diff?: string }).diff : undefined,
    },
    { includeDiff, repoFullName: repo?.fullName ?? null },
  ) as SubmissionView;
};

/**
 * Re-run CI/evaluator for a failed submission (EP-32) — same row, not a new attempt.
 * After failed CI the pull request is read again, code and text. After an evaluator failure
 * nothing changed on the student's side, so the saved copy is used.
 */
export const retrySubmission = async (
  userId: string,
  ticketId: string,
  attempt: SubmissionAttempt,
): Promise<Submission> => {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, userId },
    select: { id: true, branchName: true },
  });
  if (!ticket) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, SUBMISSION_NOT_FOUND);
  }

  const existing = await prisma.submission.findUnique({
    where: { ticketId_attempt: { ticketId, attempt } },
  });
  if (!existing) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, SUBMISSION_NOT_FOUND);
  }
  if (existing.status !== SubmissionStatus.failed) {
    throw new ApiError(HTTP_STATUS.CONFLICT, ONLY_FAILED_RETRY);
  }

  // CI already passed, so the failure came from the evaluator: just evaluate again.
  if (existing.ciPassed === true) {
    const claimed = await prisma.submission.updateMany({
      where: { id: existing.id, status: SubmissionStatus.failed },
      data: { status: SubmissionStatus.evaluating, failureReason: null },
    });
    if (claimed.count !== 1) {
      throw new ApiError(HTTP_STATUS.CONFLICT, ONLY_FAILED_RETRY);
    }
    const evaluating = await prisma.submission.findUniqueOrThrow({ where: { id: existing.id } });
    void startSubmissionPipeline(evaluating.id);
    return evaluating;
  }

  // CI failed, so the user has presumably pushed a fix: pick up the new commit.
  if (!ticket.branchName) {
    throw new ApiError(HTTP_STATUS.CONFLICT, WRONG_TICKET_STATE);
  }
  const branchState = await readBranchState(userId, ticketId, ticket.branchName);
  const first =
    attempt === 2
      ? await prisma.submission.findUnique({ where: { ticketId_attempt: { ticketId, attempt: 1 } } })
      : null;
  const evidence = await captureEvidence(userId, ticketId, {
    prNumber: branchState.prNumber,
    headSha: branchState.headSha,
    previousHeadSha: first?.headSha,
  });

  const updated = await prisma.submission.updateMany({
    where: { id: existing.id, status: SubmissionStatus.failed },
    data: {
      status: SubmissionStatus.awaiting_ci,
      failureReason: null,
      ciPassed: null,
      ciRunUrl: null,
      prNumber: branchState.prNumber,
      headSha: branchState.headSha,
      diff: branchState.diff,
      evidence,
    },
  });

  if (updated.count !== 1) {
    throw new ApiError(HTTP_STATUS.CONFLICT, ONLY_FAILED_RETRY);
  }

  const row = await prisma.submission.findUniqueOrThrow({
    where: { id: existing.id },
  });

  void settleFinishedCi(userId, ticketId, row);
  return row;
};

export interface SubmissionListItem extends SubmissionView {
  ticket: {
    id: string;
    title: string;
    category: string;
    branchName: string | null;
  };
  baseBranch: string | null;
}

const LIST_LIMIT = 100;

/** EP-35 — every submission the user has made, newest first. Diff is never included. */
export const listSubmissions = async (userId: string): Promise<SubmissionListItem[]> => {
  const rows = await prisma.submission.findMany({
    where: { ticket: { userId } },
    orderBy: { submittedAt: 'desc' },
    take: LIST_LIMIT,
    select: {
      id: true,
      attempt: true,
      status: true,
      prNumber: true,
      headSha: true,
      ciPassed: true,
      ciRunUrl: true,
      failureReason: true,
      submittedAt: true,
      evaluation: {
        select: {
          feedback: true,
          requirementsMetScore: true,
          correctnessTestsScore: true,
          codeQualityScore: true,
          problemSolvingScore: true,
          totalScore: true,
          communicationBreakdown: true,
          createdAt: true,
        },
      },
      ticket: {
        select: {
          id: true,
          branchName: true,
          content: true,
          starterRepo: { select: { fullName: true, defaultBranch: true } },
        },
      },
    },
  });

  return Promise.all(rows.map(async (row) => {
    const repo = row.ticket.starterRepo ?? (await githubService.getTicketRepo(row.ticket.id));
    const content =
      row.ticket.content && typeof row.ticket.content === 'object' && !Array.isArray(row.ticket.content)
        ? (row.ticket.content as { title?: string; category?: string })
        : {};
    const view = serializeSubmission(
      {
        id: row.id,
        attempt: row.attempt as SubmissionAttempt,
        status: row.status,
        prNumber: row.prNumber,
        headSha: row.headSha,
        ciPassed: row.ciPassed,
        ciRunUrl: row.ciRunUrl,
        failureReason: row.failureReason,
        submittedAt: row.submittedAt,
        evaluation: row.evaluation,
      },
      { includeDiff: false, repoFullName: repo?.fullName ?? null },
    ) as SubmissionView;

    return {
      ...view,
      ticket: {
        id: row.ticket.id,
        title: content.title ?? 'Untitled ticket',
        category: content.category ?? 'General',
        branchName: row.ticket.branchName,
      },
      baseBranch: repo?.defaultBranch ?? null,
    };
  }));
};
