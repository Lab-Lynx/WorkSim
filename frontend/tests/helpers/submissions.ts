import type { SubmissionListItem } from '@/types';

/** One item of GET /submissions. */
export function submissionItem(change: Partial<SubmissionListItem> = {}): SubmissionListItem {
  return {
    id: 'submission-1',
    attempt: 1,
    status: 'completed',
    prNumber: 7,
    prUrl: 'https://github.com/octo-org/work-sim/pull/7',
    headSha: 'c33bc03aa11bb22cc33dd44ee55ff66aa77bb88',
    ciPassed: true,
    ciRunUrl: 'https://github.com/octo-org/work-sim/actions/runs/1',
    failureReason: null,
    submittedAt: '2026-09-29T10:00:00.000Z',
    evaluation: {
      feedback: 'Clean fix with good tests.',
      scores: {
        requirementsMet: 90,
        correctnessTests: 80,
        codeQuality: 75,
        problemSolving: 70,
        total: 82,
      },
      createdAt: '2026-09-29T10:05:00.000Z',
    },
    ticket: {
      id: 'ticket-1',
      title: 'Fix cart quantity',
      category: 'Bug fix',
      branchName: 'ticket/cart',
    },
    baseBranch: 'main',
    ...change,
  };
}
