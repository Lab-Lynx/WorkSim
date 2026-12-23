import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SubmissionStatusLine from '@/features/tickets/components/SubmissionStatusLine';

describe('SubmissionStatusLine', () => {
  it.each([
    ['awaiting_ci', 'Tests are running.'],
    ['evaluating', 'Waiting for review.'],
    ['completed', 'Review ready.'],
  ] as const)('says what happens now for %s', (status, title) => {
    render(<SubmissionStatusLine status={status} />);
    expect(screen.getByRole('status')).toHaveTextContent(title);
    // We do not know how long it takes.
    expect(screen.getByRole('status')).not.toHaveTextContent(/%|minute/);
  });

  it('is empty after a failure, because the card shows the reason', () => {
    const { container } = render(<SubmissionStatusLine status="failed" />);
    expect(container).toBeEmptyDOMElement();
  });
});
