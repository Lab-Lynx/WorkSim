import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import CommunicationPanel from '@/features/tickets/components/CommunicationPanel';
import type { Communication } from '@/types';

const setup = (change: Partial<Communication> = {}) =>
  render(
    <CommunicationPanel
      communication={{
        mentorQuestions: 72,
        prAndCommits: 60,
        responseToFeedback: 0,
        tips: ['Say what you tried.'],
        ...change,
      }}
    />,
    { wrapper: MemoryRouter }
  );

describe('CommunicationPanel', () => {
  it('shows the three parts, also a zero, and the guide', () => {
    setup();
    expect(screen.getByText('72 / 100')).toBeInTheDocument();
    expect(screen.getByText('60 / 100')).toBeInTheDocument();
    expect(screen.getByText('0 / 100')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'How to communicate at work' })).toHaveAttribute(
      'href',
      '/guides/communication'
    );
  });

  it('explains the empty part after the first review', () => {
    setup({ responseToFeedback: null });
    expect(screen.getByText('We check this after your second submission.')).toBeInTheDocument();
    expect(screen.getAllByRole('progressbar')).toHaveLength(2);
  });

  it('shows at most three tips, as plain text', () => {
    setup({ tips: ['<b>One</b>', 'Two', 'Three', 'Four'] });
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '<b>One</b>',
      'Two',
      'Three',
    ]);
  });

  it('has no empty tips part', () => {
    setup({ tips: [] });
    expect(screen.queryByText('Tips')).not.toBeInTheDocument();
  });
});
