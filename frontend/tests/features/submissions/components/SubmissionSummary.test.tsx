import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SubmissionSummary from '@/features/submissions/components/SubmissionSummary';
import { submissionItem } from '../../../helpers/submissions';

describe('SubmissionSummary', () => {
  it('shows the ticket, the attempt, the state and the final score', () => {
    render(<SubmissionSummary submission={submissionItem({ attempt: 2 })} />);
    expect(screen.getByText('Fix cart quantity')).toBeInTheDocument();
    expect(screen.getByText(/Attempt 2 of 2/)).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText('82')).toBeInTheDocument();
  });

  it('shows no score and no note while the review runs', () => {
    render(
      <SubmissionSummary submission={submissionItem({ status: 'evaluating', evaluation: null })} />
    );
    expect(screen.queryByText(/out of/)).not.toBeInTheDocument();
    expect(screen.queryByText('Feedback only')).not.toBeInTheDocument();
  });
});
