import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import SubmissionDetailsCard from '@/features/submissions/components/SubmissionDetailsCard';
import type { SubmissionListItem } from '@/types';
import { submissionItem } from '../../../helpers/submissions';

function setup(change: Partial<SubmissionListItem> = {}, isOpen = true) {
  const onToggle = vi.fn();
  render(
    <SubmissionDetailsCard
      submission={submissionItem(change)}
      isOpen={isOpen}
      onToggle={onToggle}
    />,
    { wrapper: MemoryRouter }
  );
  return onToggle;
}

describe('SubmissionDetailsCard', () => {
  it('shows only the summary when it is closed', () => {
    const onToggle = setup({}, false);
    expect(screen.queryByText('Clean fix with good tests.')).not.toBeInTheDocument();
    const button = screen.getByRole('button', { name: /Fix cart quantity/ });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it('shows the work and hides the scores of the first attempt', () => {
    setup();
    expect(screen.getByRole('link', { name: /#7 · ticket\/cart → main/ })).toHaveAttribute(
      'href',
      'https://github.com/octo-org/work-sim/pull/7'
    );
    expect(screen.getByText('c33bc03')).toBeInTheDocument();
    expect(screen.getByText('Passed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View run/ })).toBeInTheDocument();
    expect(screen.getByText('Scores hidden')).toBeInTheDocument();
    expect(screen.getByText('Clean fix with good tests.')).toBeInTheDocument();
    expect(screen.queryByText('82')).not.toBeInTheDocument();
  });

  it('shows the score parts of the final review', () => {
    setup({ attempt: 2 });
    expect(screen.queryByText('Scores hidden')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Score breakdown' })).toBeInTheDocument();
  });

  it('shows why an attempt failed', () => {
    setup({ status: 'failed', ciPassed: false, failureReason: 'Tests failed', evaluation: null });
    expect(screen.getByRole('alert')).toHaveTextContent('Tests failed');
    expect(screen.getByText('There is no feedback for this attempt.')).toBeInTheDocument();
  });

  it('says what happens now while there is no review', () => {
    setup({ status: 'evaluating', ciPassed: null, evaluation: null });
    expect(screen.getByRole('status')).toHaveTextContent('Waiting for review.');
    expect(screen.getByText('Pending')).toBeInTheDocument();
  });
});
