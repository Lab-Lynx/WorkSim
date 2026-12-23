import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryClient } from '@/lib/queryClient';
import router from '@/routes';
import App from '@/App';
import type { User } from '@/types';

const mockUser: User = {
  id: '123e4567-e89b-12d3-a456-426614174000',
  name: 'Test Engineer',
  email: 'engineer@worksim.test',
  role: 'developer',
  emailVerifiedAt: '2026-01-01T00:00:00.000Z',
  termsVersion: '2026-11-01',
  createdAt: '2026-01-01T00:00:00.000Z',
};

function response(status: number, data: unknown, message = 'OK'): Response {
  return new Response(
    JSON.stringify({ statusCode: status, success: status >= 200 && status < 300, message, data }),
    { status, headers: { 'Content-Type': 'application/json' } }
  );
}

function mockFetch(handler: (path: string, init: RequestInit) => Response) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = input instanceof Request ? input.url : String(input);
    return Promise.resolve(handler(new URL(url).pathname, init));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('Billing flow integration', () => {
  beforeEach(async () => {
    queryClient.clear();
    await act(async () => router.navigate('/billing'));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    queryClient.clear();
    vi.useRealTimers();
  });

  it('opens the payment part from live data, and starts nothing by itself', async () => {
    const fetchMock = mockFetch((path) => {
      if (path.endsWith('/users/me')) return response(200, { user: mockUser });
      if (path.endsWith('/subscriptions/me')) {
        return response(200, { subscription: null, hasAccess: false });
      }
      if (path.endsWith('/payments/info')) {
        return response(200, {
          price: '450.00',
          currency: 'ETB',
          durationDays: 30,
          freeTicketsTotal: 3,
          freeTicketsUsed: 3,
          methods: [{ method: 'cbe', enabled: true, payee: null }],
          supportEmail: null,
          activePassEndsAt: null,
        });
      }
      if (path.endsWith('/payments/intents/current')) return response(200, { intent: null });
      if (path.endsWith('/payments')) return response(200, { payments: [] });
      return response(200, null);
    });

    render(<App />);

    expect(await screen.findByRole('button', { name: 'Pay with CBE' })).toBeEnabled();
    expect(fetchMock.mock.calls.every(([, init]) => (init?.method ?? 'GET') === 'GET')).toBe(true);
    expect(fetchMock.mock.calls.every(([, init]) => init?.credentials === 'include')).toBe(true);
  });

  it.each(['/billing/return', '/payment/return'])(
    'has no page at %s while Chapa is off',
    async (path) => {
      mockFetch((url) =>
        url.endsWith('/users/me') ? response(200, { user: mockUser }) : response(200, null)
      );
      await act(async () => router.navigate(path));
      render(<App />);

      expect(await screen.findByRole('heading', { name: /not found/i })).toBeInTheDocument();
    }
  );
});
