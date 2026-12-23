import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SocialSignIn } from '@/features/auth/components/SocialSignIn';
import { configureApiClient } from '@/lib/api/client';
import { renderAdmin as renderWithServer } from '../../../helpers/admin';

const show = (providers: () => string[], route = '/login') =>
  renderWithServer(
    <SocialSignIn />,
    { 'GET /auth/providers': () => ({ providers: providers() }) },
    { route }
  );

describe('SocialSignIn', () => {
  beforeEach(() =>
    configureApiClient({ baseUrl: 'https://api.example.com/api/v1', onSessionExpired: vi.fn() })
  );
  afterEach(() => {
    configureApiClient(null);
    vi.restoreAllMocks();
  });

  it('links to the API for each provider that has keys', async () => {
    show(() => ['google', 'github']);

    expect(await screen.findByRole('link', { name: 'Continue with Google' })).toHaveAttribute(
      'href',
      'https://api.example.com/api/v1/auth/social/google'
    );
    expect(screen.getByRole('link', { name: 'Continue with GitHub' })).toHaveAttribute(
      'href',
      'https://api.example.com/api/v1/auth/social/github'
    );
  });

  it.each([
    ['/login?from=%2Ftickets%2F1%3Ftab%3Da', '?from=%2Ftickets%2F1%3Ftab%3Da'],
    ['/login?from=%2F%2Fevil.example', ''],
    ['/login?from=https%3A%2F%2Fevil.example', ''],
  ])('sends the wanted page of %s only when it is ours', async (route, query) => {
    show(() => ['google'], route);
    expect(await screen.findByRole('link', { name: 'Continue with Google' })).toHaveAttribute(
      'href',
      `https://api.example.com/api/v1/auth/social/google${query}`
    );
  });

  it('hides a provider without keys, and one that this page does not know', async () => {
    show(() => ['github', 'other', 'constructor']);

    await screen.findByRole('link', { name: 'Continue with GitHub' });
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it.each([
    ['no provider has keys', () => []],
    [
      'the server does not answer',
      () => {
        throw new Error('down');
      },
    ],
  ])('shows nothing when %s', async (_case, providers) => {
    const { sent } = show(providers);
    await waitFor(() => expect(sent('GET')).toHaveLength(1));
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
