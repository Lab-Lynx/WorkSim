import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminFeedbackPage from '@/pages/admin/AdminFeedbackPage';
import { renderAdmin } from '../../helpers/admin';

const contactMessage = {
  id: 'c1',
  name: 'Abeba Tesfaye',
  email: 'abeba@example.com',
  topic: 'billing',
  message: 'I paid but I have no pass.',
  emailed: false,
  createdAt: '2026-11-20T10:00:00.000Z',
};

const server = {
  'GET /admin/feedback': () => ({
    items: [
      {
        id: 'f1',
        user: null,
        page: '/dashboard',
        message: '<script>alert(1)</script>',
        createdAt: '2026-11-20T10:00:00.000Z',
      },
    ],
    nextCursor: null,
  }),
  'GET /admin/contact-messages': () => ({ items: [contactMessage], nextCursor: null }),
};

describe('AdminFeedbackPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the message as plain text, with the page and the user', async () => {
    renderAdmin(<AdminFeedbackPage />, server);
    expect(await screen.findByText('<script>alert(1)</script>')).toBeInTheDocument();
    expect(screen.getByText(/deleted user · \/dashboard/i)).toBeInTheDocument();
  });

  it('shows the contact messages when the address asks for them', async () => {
    renderAdmin(<AdminFeedbackPage />, server, { route: '/admin/feedback?source=contact' });

    expect(await screen.findByText(contactMessage.message)).toBeInTheDocument();
    expect(screen.getByText(/abeba tesfaye/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: contactMessage.email })).toHaveAttribute(
      'href',
      'mailto:abeba@example.com'
    );
    // The email to support failed, so this page is the only copy.
    expect(
      screen.getByText(/billing or payment problem · .* · not emailed, only here/i)
    ).toBeInTheDocument();
  });

  it('switches between the two sources, and only asks for the one on show', async () => {
    const { sent } = renderAdmin(<AdminFeedbackPage />, server);
    expect(await screen.findByText('<script>alert(1)</script>')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Source'), { target: { value: 'contact' } });

    expect(await screen.findByText(contactMessage.message)).toBeInTheDocument();
    expect(screen.queryByText('<script>alert(1)</script>')).not.toBeInTheDocument();
    expect(sent('GET').map(([, path]) => path)).toEqual([
      '/admin/feedback',
      '/admin/contact-messages',
    ]);
  });

  it('says so when no visitor has written yet', async () => {
    renderAdmin(
      <AdminFeedbackPage />,
      { ...server, 'GET /admin/contact-messages': () => ({ items: [], nextCursor: null }) },
      { route: '/admin/feedback?source=contact' }
    );
    expect(await screen.findByText('No contact messages yet.')).toBeInTheDocument();
  });
});
