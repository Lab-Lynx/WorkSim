import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminUsersPage from '@/pages/admin/AdminUsersPage';
import { adminUser, renderAdmin } from '../../helpers/admin';

describe('AdminUsersPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('searches only when the admin sends the form', async () => {
    const { sent } = renderAdmin(<AdminUsersPage />, {
      'GET /admin/users': ({ query }) => ({
        items: query?.q ? [] : [adminUser],
        nextCursor: null,
      }),
    });
    await screen.findByRole('link', { name: 'Abeba' });

    const box = screen.getByRole('searchbox', { name: 'Search by name or email' });
    fireEvent.change(box, { target: { value: ' dawit ' } });
    expect(sent('GET')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('No user matches "dawit".')).toBeInTheDocument();
  });
});
