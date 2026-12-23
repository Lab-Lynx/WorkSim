import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SubmissionStatus, TicketStatus } from '@prisma/client';
import ApiError from '../../src/utils/ApiError.js';
import { HTTP_STATUS } from '../../src/constants/index.js';

const ticketFindFirst = vi.fn();
const ticketUpdateMany = vi.fn();
const submissionCreate = vi.fn();
const submissionFindUnique = vi.fn();
const submissionFindMany = vi.fn();
const submissionFindUniqueOrThrow = vi.fn();
const submissionUpdateMany = vi.fn();
const transaction = vi.fn();

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    ticket: {
      findFirst: ticketFindFirst,
      updateMany: ticketUpdateMany,
    },
    submission: {
      create: submissionCreate,
      findUnique: submissionFindUnique,
      findMany: submissionFindMany,
      findUniqueOrThrow: submissionFindUniqueOrThrow,
      updateMany: submissionUpdateMany,
    },
    $transaction: (fn: (tx: unknown) => Promise<unknown>) => transaction(fn),
  },
}));

const hasPaidAccess = vi.fn();
vi.mock('../../src/services/subscription.service.js', () => ({
  hasPaidAccess,
}));

const assertGitHubConnected = vi.fn();
const assertStarterRepo = vi.fn();
const getBranchSubmissionState = vi.fn();
const getPullRequestEvidence = vi.fn();
const getStarterRepoSummary = vi.fn();
const getCommitCiState = vi.fn();
vi.mock('../../src/services/github.service.js', () => ({
  assertGitHubConnected,
  assertStarterRepo,
  getBranchSubmissionState,
  getPullRequestEvidence,
  getStarterRepoSummary,
  getCommitCiState,
}));

const startSubmissionPipeline = vi.fn();
const applyCiResult = vi.fn();
vi.mock('../../src/services/submission-pipeline.js', () => ({
  startSubmissionPipeline: (...args: unknown[]) => startSubmissionPipeline(...args),
  applyCiResult: (...args: unknown[]) => applyCiResult(...args),
}));

const {
  determineSubmissionAttempt,
  submitWork,
  getSubmission,
  retrySubmission,
  listSubmissions,
} = await import('../../src/services/submission.service.js');

const userId = 'user-1';
const ticketId = '11111111-1111-4111-8111-111111111111';

const branchState = {
  fullName: 'ada/starter',
  branchName: 'ticket/x',
  defaultBranch: 'main',
  prNumber: 7,
  prUrl: 'https://github.com/ada/starter/pull/7',
  headSha: 'deadbeef',
  diff: 'diff --git a/App.tsx',
};

const ticketInProgress = {
  id: ticketId,
  userId,
  status: TicketStatus.in_progress,
  branchName: 'ticket/x',
};

describe('submission.service (doc 9 §9.2.11)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hasPaidAccess.mockResolvedValue(true);
    assertGitHubConnected.mockResolvedValue(undefined);
    assertStarterRepo.mockResolvedValue({ fullName: 'ada/starter', defaultBranch: 'main' });
    getBranchSubmissionState.mockResolvedValue(branchState);
    getPullRequestEvidence.mockResolvedValue({ title: 'T', description: 'D', commits: [], attemptDiff: null });
    getStarterRepoSummary.mockResolvedValue({
      fullName: 'ada/starter',
      defaultBranch: 'main',
    });
    startSubmissionPipeline.mockResolvedValue(undefined);
    applyCiResult.mockResolvedValue(undefined);
    getCommitCiState.mockResolvedValue({ state: 'none' });

    transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        ticket: { updateMany: ticketUpdateMany },
        submission: { create: submissionCreate },
      };
      return fn(tx);
    });
  });

  describe('determineSubmissionAttempt', () => {
    it('maps in_progress → 1 and submitted_v1 → 2', () => {
      expect(determineSubmissionAttempt(TicketStatus.in_progress)).toBe(1);
      expect(determineSubmissionAttempt(TicketStatus.submitted_v1)).toBe(2);
    });

    it.each([
      TicketStatus.assigned,
      TicketStatus.resubmitted,
      TicketStatus.done,
      TicketStatus.abandoned,
    ] as const)('throws 409 for %s', (status) => {
      expect(() => determineSubmissionAttempt(status)).toThrow(ApiError);
      try {
        determineSubmissionAttempt(status);
      } catch (err) {
        expect(err).toMatchObject({
          statusCode: HTTP_STATUS.CONFLICT,
          message: 'This ticket cannot be submitted in its current state',
        });
      }
    });
  });

  describe('submitWork', () => {
    it('creates attempt 1 awaiting_ci and advances ticket to submitted_v1', async () => {
      ticketFindFirst.mockResolvedValue(ticketInProgress);
      ticketUpdateMany.mockResolvedValue({ count: 1 });
      const created = {
        id: 'sub-1',
        ticketId,
        attempt: 1,
        status: SubmissionStatus.awaiting_ci,
        prNumber: 7,
        headSha: 'deadbeef',
        diff: branchState.diff,
      };
      submissionCreate.mockResolvedValue(created);

      const result = await submitWork(userId, ticketId);

      expect(getBranchSubmissionState).toHaveBeenCalledWith(userId, 'ticket/x');
      expect(ticketUpdateMany).toHaveBeenCalledWith({
        where: { id: ticketId, userId, status: TicketStatus.in_progress },
        data: { status: TicketStatus.submitted_v1 },
      });
      expect(submissionCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          ticketId,
          attempt: 1,
          status: SubmissionStatus.awaiting_ci,
          prNumber: 7,
          headSha: 'deadbeef',
          diff: branchState.diff,
        }),
      });
      expect(result.attempt).toBe(1);
      expect(result.diff).toBe(branchState.diff);
      await vi.waitFor(() => expect(getCommitCiState).toHaveBeenCalledWith(userId, 'deadbeef'));
      expect(applyCiResult).not.toHaveBeenCalled();
    });

    it('settles a CI run that finished before the submission existed', async () => {
      ticketFindFirst.mockResolvedValue(ticketInProgress);
      ticketUpdateMany.mockResolvedValue({ count: 1 });
      submissionCreate.mockResolvedValue({
        id: 'sub-1',
        ticketId,
        attempt: 1,
        status: SubmissionStatus.awaiting_ci,
        prNumber: 7,
        headSha: 'deadbeef',
        diff: branchState.diff,
      });
      getCommitCiState.mockResolvedValue({ state: 'passed', runUrl: 'https://ci/9' });

      await submitWork(userId, ticketId);

      await vi.waitFor(() =>
        expect(applyCiResult).toHaveBeenCalledWith('sub-1', {
          passed: true,
          runUrl: 'https://ci/9',
        }),
      );
    });

    it('still returns the submission when the CI lookup fails', async () => {
      ticketFindFirst.mockResolvedValue(ticketInProgress);
      ticketUpdateMany.mockResolvedValue({ count: 1 });
      submissionCreate.mockResolvedValue({
        id: 'sub-1',
        ticketId,
        attempt: 1,
        status: SubmissionStatus.awaiting_ci,
        prNumber: 7,
        headSha: 'deadbeef',
        diff: branchState.diff,
      });
      getCommitCiState.mockRejectedValue(new Error('github down'));

      const result = await submitWork(userId, ticketId);

      expect(result.id).toBe('sub-1');
      await vi.waitFor(() => expect(getCommitCiState).toHaveBeenCalled());
      expect(applyCiResult).not.toHaveBeenCalled();
    });

    it('rejects diffs over the configured byte limit before changing ticket state', async () => {
      ticketFindFirst.mockResolvedValue(ticketInProgress);
      getBranchSubmissionState.mockResolvedValue({
        ...branchState,
        diff: 'x'.repeat(1_048_577),
      });

      await expect(submitWork(userId, ticketId)).rejects.toMatchObject({
        statusCode: HTTP_STATUS.PAYLOAD_TOO_LARGE,
        message: 'The GitHub diff exceeds the maximum allowed size',
      });
      expect(ticketUpdateMany).not.toHaveBeenCalled();
      expect(submissionCreate).not.toHaveBeenCalled();
    });

    it('creates attempt 2 reusing PR when attempt 1 is completed', async () => {
      ticketFindFirst.mockResolvedValue({
        ...ticketInProgress,
        status: TicketStatus.submitted_v1,
      });
      submissionFindUnique.mockResolvedValue({
        id: 'sub-1',
        attempt: 1,
        status: SubmissionStatus.completed,
        prNumber: 7,
      });
      ticketUpdateMany.mockResolvedValue({ count: 1 });
      submissionCreate.mockResolvedValue({
        id: 'sub-2',
        ticketId,
        attempt: 2,
        status: SubmissionStatus.awaiting_ci,
        prNumber: 7,
        headSha: 'deadbeef',
        diff: branchState.diff,
      });

      const result = await submitWork(userId, ticketId);

      expect(result.attempt).toBe(2);
      expect(result.prNumber).toBe(7);
      expect(ticketUpdateMany).toHaveBeenCalledWith({
        where: { id: ticketId, userId, status: TicketStatus.submitted_v1 },
        data: { status: TicketStatus.resubmitted },
      });
    });

    it.each([SubmissionStatus.awaiting_ci, SubmissionStatus.evaluating, SubmissionStatus.failed])(
      'throws 409 when attempt 1 is still %s',
      async (status) => {
        ticketFindFirst.mockResolvedValue({
          ...ticketInProgress,
          status: TicketStatus.submitted_v1,
        });
        submissionFindUnique.mockResolvedValue({ id: 'sub-1', attempt: 1, status });

        await expect(submitWork(userId, ticketId)).rejects.toMatchObject({
          statusCode: HTTP_STATUS.CONFLICT,
          message: 'Wait for feedback on your first submission before resubmitting',
        });
        expect(submissionCreate).not.toHaveBeenCalled();
      },
    );

    it.each([
      TicketStatus.assigned,
      TicketStatus.resubmitted,
      TicketStatus.done,
      TicketStatus.abandoned,
    ] as const)('throws 409 for ticket status %s', async (status) => {
      ticketFindFirst.mockResolvedValue({ ...ticketInProgress, status });

      await expect(submitWork(userId, ticketId)).rejects.toMatchObject({
        statusCode: HTTP_STATUS.CONFLICT,
        message: 'This ticket cannot be submitted in its current state',
      });
      expect(submissionCreate).not.toHaveBeenCalled();
    });

    it('propagates 400 when GitHub reports no commits', async () => {
      ticketFindFirst.mockResolvedValue(ticketInProgress);
      getBranchSubmissionState.mockRejectedValue(
        new ApiError(HTTP_STATUS.BAD_REQUEST, "No commits found on branch 'ticket/x'. Push your work before submitting"),
      );

      await expect(submitWork(userId, ticketId)).rejects.toMatchObject({
        statusCode: HTTP_STATUS.BAD_REQUEST,
      });
      expect(submissionCreate).not.toHaveBeenCalled();
    });

    it('submits work without requiring paid access', async () => {
      ticketFindFirst.mockResolvedValue(ticketInProgress);
      submissionCreate.mockResolvedValue({
        id: 'sub-1',
        ticketId,
        attempt: 1,
        status: SubmissionStatus.awaiting_ci,
        prNumber: 7,
        headSha: 'deadbeef',
        ciPassed: null,
        ciRunUrl: null,
        failureReason: null,
        submittedAt: new Date(),
        diff: branchState.diff,
      });

      const result = await submitWork(userId, ticketId);
      expect(result.id).toBe('sub-1');
    });

    it('propagates 403 from GitHub connection', async () => {
      assertGitHubConnected.mockRejectedValue(
        new ApiError(HTTP_STATUS.FORBIDDEN, 'GitHub is not connected. Connect GitHub to continue'),
      );
      await expect(submitWork(userId, ticketId)).rejects.toMatchObject({
        statusCode: HTTP_STATUS.FORBIDDEN,
      });
    });

    it('throws 404 when ticket is not owned', async () => {
      ticketFindFirst.mockResolvedValue(null);
      await expect(submitWork(userId, ticketId)).rejects.toMatchObject({
        statusCode: HTTP_STATUS.NOT_FOUND,
        message: 'Ticket not found',
      });
    });

    it('throws 502 when GitHub read fails', async () => {
      ticketFindFirst.mockResolvedValue(ticketInProgress);
      getBranchSubmissionState.mockRejectedValue(new Error('network'));

      await expect(submitWork(userId, ticketId)).rejects.toMatchObject({
        statusCode: HTTP_STATUS.BAD_GATEWAY,
        message: 'Could not read your pull request from GitHub, please try again',
      });
    });

    it('double submit: second conditional update loses with 409', async () => {
      ticketFindFirst.mockResolvedValue(ticketInProgress);
      ticketUpdateMany.mockResolvedValue({ count: 0 });

      await expect(submitWork(userId, ticketId)).rejects.toMatchObject({
        statusCode: HTTP_STATUS.CONFLICT,
      });
      expect(submissionCreate).not.toHaveBeenCalled();
    });
  });

  describe('getSubmission', () => {
    it('returns processing submission without selecting diff when includeDiff=false', async () => {
      ticketFindFirst.mockResolvedValue({ id: ticketId });
      submissionFindUnique.mockResolvedValue({
        id: 'sub-1',
        attempt: 1,
        status: SubmissionStatus.awaiting_ci,
        prNumber: 7,
        headSha: 'deadbeef',
        ciPassed: null,
        ciRunUrl: null,
        failureReason: null,
        submittedAt: new Date('2026-04-01T00:00:00.000Z'),
        updatedAt: new Date(),
        evaluation: null,
      });

      const view = await getSubmission(userId, ticketId, 1, false);

      expect(submissionFindUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          select: expect.objectContaining({ diff: false }),
        }),
      );
      expect(view).not.toHaveProperty('diff');
      expect(view.evaluation).toBeNull();
    });

    it('includes diff when requested', async () => {
      ticketFindFirst.mockResolvedValue({ id: ticketId });
      submissionFindUnique.mockResolvedValue({
        id: 'sub-1',
        attempt: 1,
        status: SubmissionStatus.awaiting_ci,
        prNumber: 7,
        headSha: 'deadbeef',
        ciPassed: null,
        ciRunUrl: null,
        failureReason: null,
        submittedAt: new Date('2026-04-01T00:00:00.000Z'),
        updatedAt: new Date(),
        evaluation: null,
        diff: branchState.diff,
      });

      const view = await getSubmission(userId, ticketId, 1, true);
      expect(view.diff).toBe(branchState.diff);
    });

    it('returns null scores for completed attempt 1', async () => {
      ticketFindFirst.mockResolvedValue({ id: ticketId });
      submissionFindUnique.mockResolvedValue({
        id: 'sub-1',
        attempt: 1,
        status: SubmissionStatus.completed,
        prNumber: 7,
        headSha: 'deadbeef',
        ciPassed: true,
        ciRunUrl: null,
        failureReason: null,
        submittedAt: new Date('2026-04-01T00:00:00.000Z'),
        evaluation: {
          feedback: 'nice',
          requirementsMetScore: null,
          correctnessTestsScore: null,
          codeQualityScore: null,
          problemSolvingScore: null,
          totalScore: null,
          createdAt: new Date('2026-04-01T01:00:00.000Z'),
        },
      });

      const view = await getSubmission(userId, ticketId, 1, false);
      expect(view.evaluation?.scores).toBeNull();
    });

    it('returns category scores for completed attempt 2', async () => {
      ticketFindFirst.mockResolvedValue({ id: ticketId });
      submissionFindUnique.mockResolvedValue({
        id: 'sub-2',
        attempt: 2,
        status: SubmissionStatus.completed,
        prNumber: 7,
        headSha: 'cafe',
        ciPassed: true,
        ciRunUrl: null,
        failureReason: null,
        submittedAt: new Date('2026-04-02T00:00:00.000Z'),
        evaluation: {
          feedback: 'done',
          requirementsMetScore: 80,
          correctnessTestsScore: 60,
          codeQualityScore: 70,
          problemSolvingScore: 90,
          totalScore: 74.5,
          createdAt: new Date('2026-04-02T01:00:00.000Z'),
        },
      });

      const view = await getSubmission(userId, ticketId, 2, false);
      expect(view.evaluation?.scores).toEqual({
        requirementsMet: 80,
        correctnessTests: 60,
        codeQuality: 70,
        problemSolving: 90,
        total: 74.5,
      });
    });

    it('returns failed status and reason', async () => {
      ticketFindFirst.mockResolvedValue({ id: ticketId });
      submissionFindUnique.mockResolvedValue({
        id: 'sub-1',
        attempt: 1,
        status: SubmissionStatus.failed,
        prNumber: 7,
        headSha: 'deadbeef',
        ciPassed: false,
        ciRunUrl: null,
        failureReason: 'CI cancelled',
        submittedAt: new Date('2026-04-01T00:00:00.000Z'),
        evaluation: null,
      });

      const view = await getSubmission(userId, ticketId, 1, false);
      expect(view.status).toBe(SubmissionStatus.failed);
      expect(view.failureReason).toBe('CI cancelled');
    });

    describe('a submission that waits', () => {
      const MINUTE = 60_000;
      let count = 0;
      /** Every test gets its own ID, because GitHub is asked once a minute for each submission. */
      const waiting = (minutes: number, status: SubmissionStatus = SubmissionStatus.awaiting_ci) => {
        const row = {
          id: `waiting-${++count}`,
          attempt: 1,
          status,
          prNumber: 7,
          headSha: 'deadbeef',
          ciPassed: status === SubmissionStatus.evaluating ? true : null,
          ciRunUrl: null,
          failureReason: null,
          submittedAt: new Date(),
          updatedAt: new Date(Date.now() - minutes * MINUTE),
          evaluation: null,
        };
        ticketFindFirst.mockResolvedValue({ id: ticketId });
        submissionFindUnique.mockResolvedValue(row);
        submissionUpdateMany.mockResolvedValue({ count: 1 });
        return row;
      };
      const poll = () => getSubmission(userId, ticketId, 1, false);

      it('asks GitHub for the result when the webhook does not come, at most once a minute', async () => {
        const { id } = waiting(2);
        getCommitCiState.mockResolvedValue({ state: 'passed', runUrl: 'run' });
        await Promise.all([poll(), poll()]);
        await poll();
        expect(getCommitCiState).toHaveBeenCalledTimes(1);
        expect(getCommitCiState).toHaveBeenCalledWith(userId, 'deadbeef');
        expect(applyCiResult).toHaveBeenCalledWith(id, { passed: true, runUrl: 'run' });
        expect(submissionUpdateMany).not.toHaveBeenCalled();
      });

      it('does nothing in the first minute', async () => {
        waiting(0.5);
        await poll();
        expect(getCommitCiState).not.toHaveBeenCalled();
      });

      it.each(['none', 'pending'])('keeps waiting before the limit when GitHub says %s', async (state) => {
        waiting(29);
        getCommitCiState.mockResolvedValue({ state });
        await poll();
        expect(submissionUpdateMany).not.toHaveBeenCalled();
      });

      it.each([
        ['has no result', () => getCommitCiState.mockResolvedValue({ state: 'none' })],
        ['does not answer', () => getCommitCiState.mockRejectedValue(new Error('down'))],
      ])('fails after 30 minutes when GitHub %s, so the user can retry', async (_name, arrange) => {
        const { id, updatedAt } = waiting(31);
        arrange();
        await poll();
        expect(submissionUpdateMany).toHaveBeenCalledWith({
          where: { id, status: SubmissionStatus.awaiting_ci, updatedAt },
          data: { status: SubmissionStatus.failed, failureReason: expect.stringMatching(/30 minutes/) },
        });
      });

      it('uses a late CI result and does not fail the submission', async () => {
        waiting(31);
        getCommitCiState.mockResolvedValue({ state: 'passed', runUrl: null });
        await poll();
        expect(applyCiResult).toHaveBeenCalled();
        expect(submissionUpdateMany).not.toHaveBeenCalled();
      });

      it('fails an evaluation that stopped in the middle, without asking GitHub', async () => {
        const { id, updatedAt } = waiting(31, SubmissionStatus.evaluating);
        await poll();
        expect(getCommitCiState).not.toHaveBeenCalled();
        expect(submissionUpdateMany).toHaveBeenCalledWith({
          where: { id, status: SubmissionStatus.evaluating, updatedAt },
          data: { status: SubmissionStatus.failed, failureReason: expect.stringMatching(/feedback/) },
        });
      });
    });

    it('throws 404 Submission not found when missing or not owned', async () => {
      ticketFindFirst.mockResolvedValue(null);
      await expect(getSubmission(userId, ticketId, 1, false)).rejects.toMatchObject({
        statusCode: HTTP_STATUS.NOT_FOUND,
        message: 'Submission not found',
      });

      ticketFindFirst.mockResolvedValue({ id: ticketId });
      submissionFindUnique.mockResolvedValue(null);
      await expect(getSubmission(userId, ticketId, 1, false)).rejects.toMatchObject({
        statusCode: HTTP_STATUS.NOT_FOUND,
        message: 'Submission not found',
      });
    });
  });

  describe('evidence snapshot (FR-86)', () => {
    beforeEach(() => {
      ticketFindFirst.mockResolvedValue(ticketInProgress);
      ticketUpdateMany.mockResolvedValue({ count: 1 });
      submissionCreate.mockResolvedValue({ id: 'sub-1', headSha: 'deadbeef' });
    });
    const saved = () => submissionCreate.mock.calls[0]![0].data.evidence;

    it('saves title, description, commits and the time, inside the evaluator limits', async () => {
      getPullRequestEvidence.mockResolvedValue({
        title: 'T'.repeat(500),
        description: `a\u0000b${'d'.repeat(5000)}`,
        // The emoji sits on the limit, so a plain cut would leave half of it.
        commits: Array.from({ length: 40 }, (_, i) => ({ sha: `s${i}`, message: `${'m'.repeat(299)}😀` })),
        attemptDiff: null,
      });
      await submitWork(userId, ticketId);

      expect(getPullRequestEvidence).toHaveBeenCalledTimes(1);
      expect(getPullRequestEvidence).toHaveBeenCalledWith(userId, {
        prNumber: 7,
        headSha: 'deadbeef',
        previousHeadSha: undefined,
      });
      const evidence = saved();
      expect(Object.keys(evidence)).toEqual(['title', 'description', 'commits', 'capturedAt']);
      expect(evidence.title).toHaveLength(200);
      expect(evidence.description).toHaveLength(4000);
      expect(evidence.description.startsWith('abd')).toBe(true);
      expect(evidence.commits).toHaveLength(30);
      expect(evidence.commits[29]).toEqual({ sha: 's39', message: 'm'.repeat(299) });
      expect(Date.parse(evidence.capturedAt)).not.toBeNaN();
    });

    it('attempt 2 also saves what changed since attempt 1', async () => {
      ticketFindFirst.mockResolvedValue({ ...ticketInProgress, status: TicketStatus.submitted_v1 });
      submissionFindUnique.mockResolvedValue({ status: SubmissionStatus.completed, headSha: 'first-head' });
      getPullRequestEvidence.mockResolvedValue({
        title: 'T',
        description: 'D',
        commits: [],
        attemptDiff: 'x'.repeat(300_000),
      });
      await submitWork(userId, ticketId);

      expect(getPullRequestEvidence).toHaveBeenCalledWith(
        userId,
        expect.objectContaining({ previousHeadSha: 'first-head' }),
      );
      expect(saved().attemptDiff).toHaveLength(200_000);
    });

    it.each([
      [new ApiError(502, 'GitHub is limiting requests right now'), 502, /limiting/],
      [new ApiError(403, 'Reconnect GitHub'), 403, /Reconnect/],
      [new Error('socket secret'), 502, /Could not read your pull request/],
    ])('a GitHub failure saves nothing: %s', async (failure, statusCode, message) => {
      getPullRequestEvidence.mockRejectedValue(failure);
      await expect(submitWork(userId, ticketId)).rejects.toMatchObject({
        statusCode,
        message: expect.stringMatching(message),
      });
      expect(transaction).not.toHaveBeenCalled();
    });
  });

  describe('retrySubmission', () => {
    const failedRow = {
      id: 'sub-1',
      ticketId,
      attempt: 1,
      status: SubmissionStatus.failed,
      prNumber: 7,
      headSha: 'deadbeef',
      diff: branchState.diff,
      failureReason: 'boom',
    };

    const ownedTicket = { id: ticketId, branchName: 'ticket/x' };

    it('after a CI failure, re-reads the branch and resets the same row to awaiting_ci', async () => {
      ticketFindFirst.mockResolvedValue(ownedTicket);
      submissionFindUnique.mockResolvedValue({ ...failedRow, ciPassed: false });
      submissionUpdateMany.mockResolvedValue({ count: 1 });
      submissionFindUniqueOrThrow.mockResolvedValue({
        ...failedRow,
        status: SubmissionStatus.awaiting_ci,
        failureReason: null,
      });

      const result = await retrySubmission(userId, ticketId, 1);

      expect(getBranchSubmissionState).toHaveBeenCalledWith(userId, 'ticket/x');
      expect(submissionUpdateMany).toHaveBeenCalledWith({
        where: { id: 'sub-1', status: SubmissionStatus.failed },
        data: expect.objectContaining({
          status: SubmissionStatus.awaiting_ci,
          failureReason: null,
          ciPassed: null,
          headSha: 'deadbeef',
          diff: branchState.diff,
        }),
      });
      expect(result.id).toBe('sub-1');
      expect(result.attempt).toBe(1);
      await vi.waitFor(() => expect(getCommitCiState).toHaveBeenCalledWith(userId, 'deadbeef'));
      expect(startSubmissionPipeline).not.toHaveBeenCalled();
      expect(submissionCreate).not.toHaveBeenCalled();
    });

    it('after a CI failure, saves the new pull request text', async () => {
      ticketFindFirst.mockResolvedValue(ownedTicket);
      submissionFindUnique.mockImplementation(({ where }) =>
        Promise.resolve(
          where.ticketId_attempt.attempt === 1
            ? { headSha: 'first-head' }
            : { ...failedRow, attempt: 2, ciPassed: false },
        ),
      );
      submissionUpdateMany.mockResolvedValue({ count: 1 });
      submissionFindUniqueOrThrow.mockResolvedValue(failedRow);
      getPullRequestEvidence.mockResolvedValue({ title: 'T', description: 'Better', commits: [], attemptDiff: 'new' });

      await retrySubmission(userId, ticketId, 2);

      expect(getPullRequestEvidence).toHaveBeenCalledWith(userId, {
        prNumber: 7,
        headSha: 'deadbeef',
        previousHeadSha: 'first-head',
      });
      expect(submissionUpdateMany.mock.calls[0]![0].data.evidence).toMatchObject({
        description: 'Better',
        attemptDiff: 'new',
      });
    });

    it('a GitHub failure during a retry changes nothing', async () => {
      ticketFindFirst.mockResolvedValue(ownedTicket);
      submissionFindUnique.mockResolvedValue({ ...failedRow, ciPassed: false });
      getPullRequestEvidence.mockRejectedValue(new ApiError(502, 'GitHub is limiting requests right now'));

      await expect(retrySubmission(userId, ticketId, 1)).rejects.toMatchObject({ statusCode: 502 });
      expect(submissionUpdateMany).not.toHaveBeenCalled();
    });

    it('after an evaluator failure, keeps the passed CI and only re-runs evaluation', async () => {
      ticketFindFirst.mockResolvedValue(ownedTicket);
      submissionFindUnique.mockResolvedValue({ ...failedRow, ciPassed: true });
      submissionUpdateMany.mockResolvedValue({ count: 1 });
      submissionFindUniqueOrThrow.mockResolvedValue({
        ...failedRow,
        ciPassed: true,
        status: SubmissionStatus.evaluating,
        failureReason: null,
      });

      const result = await retrySubmission(userId, ticketId, 1);

      expect(submissionUpdateMany).toHaveBeenCalledWith({
        where: { id: 'sub-1', status: SubmissionStatus.failed },
        data: { status: SubmissionStatus.evaluating, failureReason: null },
      });
      expect(getBranchSubmissionState).not.toHaveBeenCalled();
      expect(getPullRequestEvidence).not.toHaveBeenCalled();
      expect(startSubmissionPipeline).toHaveBeenCalledWith('sub-1');
      expect(result.status).toBe(SubmissionStatus.evaluating);
    });

    it.each([
      SubmissionStatus.awaiting_ci,
      SubmissionStatus.evaluating,
      SubmissionStatus.completed,
    ])('throws 409 when status is %s', async (status) => {
      ticketFindFirst.mockResolvedValue({ id: ticketId });
      submissionFindUnique.mockResolvedValue({ ...failedRow, status });

      await expect(retrySubmission(userId, ticketId, 1)).rejects.toMatchObject({
        statusCode: HTTP_STATUS.CONFLICT,
        message: 'Only a failed submission can be retried',
      });
    });

    it('concurrent retry loses when conditional update returns 0', async () => {
      ticketFindFirst.mockResolvedValue({ id: ticketId });
      submissionFindUnique.mockResolvedValue(failedRow);
      submissionUpdateMany.mockResolvedValue({ count: 0 });

      await expect(retrySubmission(userId, ticketId, 1)).rejects.toMatchObject({
        statusCode: HTTP_STATUS.CONFLICT,
      });
      expect(startSubmissionPipeline).not.toHaveBeenCalled();
    });

    it('retries submission without requiring paid access and throws 404 when not owned', async () => {
      ticketFindFirst.mockResolvedValue(null);
      await expect(retrySubmission(userId, ticketId, 1)).rejects.toMatchObject({
        statusCode: HTTP_STATUS.NOT_FOUND,
        message: 'Submission not found',
      });
    });
  });
});

describe('listSubmissions (EP-35)', () => {
  beforeEach(() => {
    submissionFindMany.mockReset();
    getStarterRepoSummary.mockReset();
  });

  const row = {
    id: 'sub-1',
    attempt: 1,
    status: SubmissionStatus.completed,
    prNumber: 12,
    headSha: 'abc1234',
    ciPassed: true,
    ciRunUrl: null,
    failureReason: null,
    submittedAt: new Date('2026-04-01T10:00:00.000Z'),
    evaluation: null,
    ticket: {
      id: ticketId,
      branchName: 'fix/cart-race',
      content: { title: 'Fix cart race', category: 'Bug Fix' },
    },
  };

  it('returns an empty list without looking up the repo when there are no submissions', async () => {
    submissionFindMany.mockResolvedValue([]);

    await expect(listSubmissions(userId)).resolves.toEqual([]);
    expect(getStarterRepoSummary).not.toHaveBeenCalled();
  });

  it('scopes the query to the user and orders newest first', async () => {
    submissionFindMany.mockResolvedValue([]);

    await listSubmissions(userId);

    expect(submissionFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { ticket: { userId } },
        orderBy: { submittedAt: 'desc' },
      }),
    );
  });

  it('maps rows to submissions with ticket info, PR url and base branch, without a diff', async () => {
    submissionFindMany.mockResolvedValue([row]);
    getStarterRepoSummary.mockResolvedValue({ fullName: 'octo/starter', defaultBranch: 'main' });

    const [item] = await listSubmissions(userId);

    expect(item).toMatchObject({
      id: 'sub-1',
      attempt: 1,
      prNumber: 12,
      prUrl: 'https://github.com/octo/starter/pull/12',
      baseBranch: 'main',
      ticket: { id: ticketId, title: 'Fix cart race', category: 'Bug Fix', branchName: 'fix/cart-race' },
    });
    expect(item).not.toHaveProperty('diff');
  });

  it('falls back to safe defaults when ticket content or the repo is missing', async () => {
    submissionFindMany.mockResolvedValue([{ ...row, ticket: { ...row.ticket, content: null } }]);
    getStarterRepoSummary.mockResolvedValue(null);

    const [item] = await listSubmissions(userId);

    expect(item.ticket.title).toBe('Untitled ticket');
    expect(item.ticket.category).toBe('General');
    expect(item.baseBranch).toBeNull();
  });
});
