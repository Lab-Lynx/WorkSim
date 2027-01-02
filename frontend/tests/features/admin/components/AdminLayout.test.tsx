import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminLayout from '@/features/admin/components/AdminLayout';
import { renderAdmin } from '../../../helpers/admin';

describe('AdminLayout', () => {
  afterEach(() => vi.restoreAllMocks());

  it('links to every admin page and marks only the open one', () => {
    renderAdmin(<AdminLayout />, {}, { route: '/admin/payments/p1' });
    const links = within(screen.getByRole('navigation', { name: 'Admin' })).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Overview',
      'Payments',
      'Payee accounts',
      'Users',
      'Audit log',
      'Feedback',
    ]);
    expect(links.filter((link) => link.hasAttribute('aria-current'))).toEqual([links[1]]);
  });
});
