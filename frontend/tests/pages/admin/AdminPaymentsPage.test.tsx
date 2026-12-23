import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminPaymentsPage from '@/pages/admin/AdminPaymentsPage';
import { adminPayment, renderAdmin } from '../../helpers/admin';

const server = {
  'GET /admin/payments': ({ query }: { query?: Record<string, unknown> }) => ({
    items: query?.status === 'under_review' ? [adminPayment] : [],
    nextCursor: null,
  }),
};

describe('AdminPaymentsPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('starts with the payments that wait, and filters', async () => {
    renderAdmin(<AdminPaymentsPage />, server);
    expect(await screen.findByRole('link', { name: 'Abeba' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'rejected' } });
    expect(await screen.findByText('No payments with this status.')).toBeInTheDocument();
  });

  it.each([
    ['?status=rejected', 'rejected'],
    ['?status=nonsense', 'under_review'],
  ])('reads the filter from %s', async (search, status) => {
    const { sent } = renderAdmin(<AdminPaymentsPage />, server, {
      route: `/admin/payments${search}`,
    });
    await waitFor(() => expect(sent('GET')[0][2]?.query?.status).toBe(status));
  });
});
