import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminUsersTable from '@/features/admin/components/AdminUsersTable';
import { adminUser, renderAdmin } from '../../../helpers/admin';

describe('AdminUsersTable', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows name, email, state, pass, tickets and certificate', () => {
    renderAdmin(<AdminUsersTable users={[{ ...adminUser, disabled: true }]} />);
    expect(screen.getByRole('link', { name: 'Abeba' })).toHaveAttribute('href', '/admin/users/u1');
    const row = screen.getAllByRole('row')[1];
    for (const text of ['abeba@example.com', 'Disabled', '20 Dec 2026', '4 of 5', 'Yes']) {
      expect(row).toHaveTextContent(text);
    }
  });

  it('flags only the exception: unverified users get a badge, verified ones do not', () => {
    renderAdmin(
      <AdminUsersTable
        users={[
          { ...adminUser, id: 'u1', verified: false },
          { ...adminUser, id: 'u2', verified: true },
        ]}
      />,
    );
    expect(screen.getByText('Not verified')).toBeInTheDocument();
    expect(screen.queryByText('Verified')).not.toBeInTheDocument();
  });
});
