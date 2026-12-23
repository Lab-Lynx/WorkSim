import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VerifiedGate } from '@/features/layout/components/VerifiedGate';
import { renderAdmin as renderWithServer } from '../../../helpers/admin';

const show = (emailVerifiedAt: string | null) =>
  renderWithServer(
    <VerifiedGate>{(isBlocked) => <button disabled={isBlocked}>Go</button>}</VerifiedGate>,
    { 'GET /users/me': () => ({ user: { id: 'u1', emailVerifiedAt } }) }
  );

describe('VerifiedGate', () => {
  afterEach(() => vi.restoreAllMocks());

  it('blocks the action and says why until the email is verified', async () => {
    show(null);
    expect(await screen.findByText(/Verify your email first/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Send me a new link' })).toHaveAttribute(
      'href',
      '/verify-email'
    );
  });

  it('does nothing for a verified user', async () => {
    const { sent } = show('2026-11-01T00:00:00.000Z');
    await waitFor(() => expect(sent('GET')).toHaveLength(1));
    expect(screen.getByRole('button', { name: 'Go' })).toBeEnabled();
    expect(screen.queryByText(/Verify your email first/)).not.toBeInTheDocument();
  });
});
