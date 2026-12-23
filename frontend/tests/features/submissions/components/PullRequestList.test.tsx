import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PullRequestList from '@/features/submissions/components/PullRequestList';
import type { SubmissionListItem } from '@/types';

const item = {
  id: 's1',
  prNumber: 2,
  prUrl: 'https://github.com/a/b/pull/2',
  headSha: 'c33bc03aa11bb22cc33dd44ee55ff66aa77bb88',
  submittedAt: '2026-10-11T10:00:00.000Z',
  ticket: { id: 't1', title: 'Add settings', category: 'Frontend', branchName: null },
} as SubmissionListItem;

describe('PullRequestList', () => {
  it('links each pull request with its short commit and date', () => {
    render(<PullRequestList items={[item]} />);

    expect(screen.getByRole('link', { name: 'PR #2 · Add settings' })).toHaveAttribute(
      'href',
      item.prUrl
    );
    expect(screen.getByText('c33bc03')).toBeInTheDocument();
    expect(screen.getByText('11 Oct 2026')).toBeInTheDocument();
  });
});
