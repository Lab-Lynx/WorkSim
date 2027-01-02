import { render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import SubmissionsPanel from '@/features/tickets/components/SubmissionsPanel';
import type { Submission, SubmissionAttempt } from '@/types';

vi.mock('@/features/tickets/components/SubmissionCard', () => ({
	default: ({ submission }: { submission: Submission }) => (
		<div data-testid={`submission-attempt-${submission.attempt}`}>Attempt {submission.attempt}</div>
	),
}));

const makeSubmission = (attempt: SubmissionAttempt): Submission => ({
	id: `submission-${attempt}`,
	attempt,
	status: 'failed',
	prNumber: 42,
	prUrl: 'https://github.com/example/repo/pull/42',
	headSha: 'abc123',
	ciPassed: false,
	ciRunUrl: null,
	failureReason: 'Review failed',
	submittedAt: '2026-09-29T18:00:00Z',
	evaluation: null,
});

function renderPanel(overrides: Partial<ComponentProps<typeof SubmissionsPanel>> = {}) {
	const props: ComponentProps<typeof SubmissionsPanel> = {
		ticketId: 'ticket-1',
		submissions: [makeSubmission(1), makeSubmission(2)],
		onSettled: vi.fn(),
		...overrides,
	};

	return { ...render(<SubmissionsPanel {...props} />), props };
}

describe('SubmissionsPanel', () => {
	it('renders submissions in attempt order', () => {
		renderPanel({ submissions: [makeSubmission(2), makeSubmission(1)] });

		expect(screen.getAllByTestId(/submission-attempt-/).map((card) => card.dataset.testid)).toEqual([
			'submission-attempt-1',
			'submission-attempt-2',
		]);
	});

	it('shows the specified empty state when there are no submissions', () => {
		renderPanel({ submissions: [] });

		expect(screen.getByText('No submissions yet.')).toBeInTheDocument();
		expect(screen.getByText('Push your work to your ticket branch, then submit.')).toBeInTheDocument();
	});

	it('leaves the retry action to the ticket action bar', () => {
		renderPanel();

		expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();
	});
});
