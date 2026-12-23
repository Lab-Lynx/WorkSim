import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TERMS_VERSION } from '@/config/app.config';
import TermsGate from '@/features/terms/components/TermsGate';
import { renderAdmin } from '../../../helpers/admin';

const setup = (termsVersion: string | null) =>
  renderAdmin(
    <Routes>
      <Route element={<TermsGate />}>
        <Route path="*" element={<p>Dashboard</p>} />
      </Route>
    </Routes>,
    { 'GET /users/me': () => ({ user: { id: 'u1', name: 'Abeba', termsVersion } }) }
  );

describe('TermsGate', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([null, '2020-01-01'])('asks a user with version %s first', async (version) => {
    setup(version);
    expect(await screen.findByRole('button', { name: 'Accept and continue' })).toBeInTheDocument();
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
  });

  it('does not ask a user who accepted the current version', async () => {
    const { sent } = setup(TERMS_VERSION);
    await vi.waitFor(() => expect(sent('GET')).toHaveLength(1));
    expect(await screen.findByText('Dashboard')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});
