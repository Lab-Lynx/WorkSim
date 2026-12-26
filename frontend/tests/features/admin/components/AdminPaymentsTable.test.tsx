import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminPaymentsTable from '@/features/admin/components/AdminPaymentsTable';
import { adminPayment, renderAdmin } from '../../../helpers/admin';

describe('AdminPaymentsTable', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows who paid, how, and the reference', () => {
    renderAdmin(
      <AdminPaymentsTable
        payments={[
          adminPayment,
          { ...adminPayment, id: 'p2', reference: null, user: { ...adminPayment.user, name: null } },
        ]}
      />
    );
    expect(screen.getByRole('link', { name: 'Abeba' })).toHaveAttribute(
      'href',
      '/admin/payments/p1'
    );
    const [, first, second] = screen.getAllByRole('row');
    for (const text of ['abeba@example.com', 'CBE', '450 ETB', 'Under review', 'FT26ABC123']) {
      expect(first).toHaveTextContent(text);
    }
    expect(second).toHaveTextContent('—');
    expect(screen.getByRole('link', { name: 'abeba@example.com' })).toBeInTheDocument();
  });
});
