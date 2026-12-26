import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminUserPage from '@/pages/admin/AdminUserPage';
import { adminUserDetail, renderAdmin } from '../../helpers/admin';

const setup = (user: object) =>
  renderAdmin(
    <AdminUserPage />,
    { 'GET /admin/users/u1': () => ({ user: { ...adminUserDetail, ...user } }) },
    { route: '/admin/users/u1', path: '/admin/users/:userId' }
  );

describe('AdminUserPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the account, tickets, payments, certificate and things to check', async () => {
    setup({});
    expect(await screen.findByRole('heading', { name: 'Abeba' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'WS-9F3K2L' })).toHaveAttribute(
      'href',
      '/verify/WS-9F3K2L'
    );
    expect(screen.getByRole('table', { name: 'Tickets' })).toHaveTextContent('react-settings');
    expect(screen.getByRole('table', { name: 'Payments' })).toHaveTextContent('450 ETB');
    expect(screen.getByRole('region', { name: 'Things to check' })).toHaveTextContent(
      /high score.*: react-settings/i
    );
  });

  it('shows user text as text, never as HTML', async () => {
    setup({ name: '<img src=x>', disabled: true, disabledReason: '<b>Spam</b>' });
    expect(await screen.findByRole('heading', { name: '<img src=x>' })).toBeInTheDocument();
    expect(screen.getByText('Disabled: <b>Spam</b>')).toBeInTheDocument();
  });
});
