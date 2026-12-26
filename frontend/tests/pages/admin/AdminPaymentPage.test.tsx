import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import AdminPaymentPage from '@/pages/admin/AdminPaymentPage';
import type { AdminPaymentDetail } from '@/types';
import { adminPaymentDetail, renderAdmin } from '../../helpers/admin';

const at = { route: '/admin/payments/p1', path: '/admin/payments/:paymentId' };

describe('AdminPaymentPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows what an admin needs, and removes the buttons after the decision', async () => {
    let payment: AdminPaymentDetail = adminPaymentDetail;
    renderAdmin(
      <AdminPaymentPage />,
      {
        'GET /admin/payments/p1': () => ({ payment }),
        'POST /admin/payments/p1/approve': () => {
          payment = { ...payment, status: 'succeeded' };
          return null;
        },
      },
      at
    );
    expect(await screen.findByRole('heading', { name: '450 ETB from Abeba' })).toBeInTheDocument();
    for (const text of ['WS-7K2', 'ABEBA T', 'Checking service did not answer']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByText('Succeeded')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument()
    );
  });

  it('still says why, after another admin was faster', async () => {
    let payment: AdminPaymentDetail = adminPaymentDetail;
    renderAdmin(
      <AdminPaymentPage />,
      {
        'GET /admin/payments/p1': () => ({ payment }),
        'POST /admin/payments/p1/approve': () => {
          payment = { ...payment, status: 'rejected' };
          throw new ApiError(409, 'This payment was already decided', 'api');
        },
      },
      at
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByText('Rejected')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('This payment was already decided');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
