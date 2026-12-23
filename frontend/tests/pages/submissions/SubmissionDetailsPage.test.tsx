import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SubmissionDetailsPage from '@/pages/submissions/SubmissionDetailsPage';
import { renderAdmin } from '../../helpers/admin';
import { submissionItem } from '../../helpers/submissions';

const first = submissionItem();
const second = submissionItem({ id: 'submission-2', attempt: 2 });
const other = submissionItem({
  id: 'submission-3',
  ticket: { ...first.ticket, id: 'ticket-2', title: 'Another ticket' },
});

const setup = (ticketId: string) =>
  renderAdmin(
    <SubmissionDetailsPage />,
    { 'GET /submissions': () => ({ items: [other, first, second] }) },
    { route: `/submissions/${ticketId}`, path: '/submissions/:ticketId' }
  );

describe('SubmissionDetailsPage', () => {
  it('shows the attempts of one ticket, with the last one open', async () => {
    setup('ticket-1');
    const last = await screen.findByRole('button', { name: /Attempt 2 of 2/ });
    const earlier = screen.getByRole('button', { name: /Attempt 1 of 2/ });
    expect(last).toHaveAttribute('aria-expanded', 'true');
    expect(earlier).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Another ticket')).not.toBeInTheDocument();

    fireEvent.click(earlier);
    expect(earlier).toHaveAttribute('aria-expanded', 'true');
    expect(last).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(earlier);
    expect(earlier).toHaveAttribute('aria-expanded', 'false');
  });

  it('links back to the list and to the ticket', async () => {
    setup('ticket-1');
    expect(await screen.findByRole('link', { name: /see the diff/ })).toHaveAttribute(
      'href',
      '/tickets/ticket-1?tab=submissions'
    );
    expect(screen.getByRole('link', { name: 'Back to all submissions' })).toHaveAttribute(
      'href',
      '/submissions'
    );
  });

  it('says when there is nothing for this ticket', async () => {
    setup('unknown');
    expect(await screen.findByText('Submission not found')).toBeInTheDocument();
  });
});
