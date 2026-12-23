import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminFeedbackPage from '@/pages/admin/AdminFeedbackPage';
import { renderAdmin } from '../../helpers/admin';

describe('AdminFeedbackPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the message as plain text, with the page and the user', async () => {
    renderAdmin(<AdminFeedbackPage />, {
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
    });
    expect(await screen.findByText('<script>alert(1)</script>')).toBeInTheDocument();
    expect(screen.getByText(/deleted user · \/dashboard/i)).toBeInTheDocument();
  });
});
