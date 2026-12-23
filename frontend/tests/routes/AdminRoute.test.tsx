import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminRoute from '@/routes/AdminRoute';
import { renderAdmin } from '../helpers/admin';

const setup = (role: string) =>
  renderAdmin(
    <Routes>
      <Route element={<AdminRoute />}>
        <Route path="*" element={<p>Secret numbers</p>} />
      </Route>
    </Routes>,
    { 'GET /users/me': () => ({ user: { id: 'u1', name: 'Abeba', role } }) }
  );

describe('AdminRoute', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the page to an admin', async () => {
    setup('admin');
    expect(await screen.findByText('Secret numbers')).toBeInTheDocument();
  });

  it('shows a 403 message to everyone else', async () => {
    setup('user');
    expect(await screen.findByText(/error 403/i)).toBeInTheDocument();
    expect(screen.queryByText('Secret numbers')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to dashboard' })).toBeInTheDocument();
  });
});
