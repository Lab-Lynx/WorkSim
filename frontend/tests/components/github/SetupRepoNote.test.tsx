import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SetupRepoNote from '@/components/github/SetupRepoNote';
import { SETUP_REPO_NOTE } from '@/content/onboarding';

describe('SetupRepoNote', () => {
  it('tells the learner the starter repository is a real codebase to read first', () => {
    render(<SetupRepoNote repoFullName="kira07sj/work-simulator" />);

    expect(screen.getByRole('heading', { name: SETUP_REPO_NOTE.title })).toBeInTheDocument();
    for (const line of SETUP_REPO_NOTE.lines) {
      expect(screen.getByText(line)).toBeInTheDocument();
    }
  });

  it('links to the repository on GitHub when the name is known', () => {
    render(<SetupRepoNote repoFullName="kira07sj/work-simulator" />);

    expect(screen.getByRole('link', { name: /Open your repository on GitHub/ })).toHaveAttribute(
      'href',
      'https://github.com/kira07sj/work-simulator'
    );
  });

  it('keeps the advice and shows no link when there is no repository name', () => {
    render(<SetupRepoNote />);

    expect(screen.getByRole('heading', { name: SETUP_REPO_NOTE.title })).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows no link when the repository name is not a real owner/name pair', () => {
    render(<SetupRepoNote repoFullName="not-a-repo" />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
