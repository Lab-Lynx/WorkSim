import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { vi } from 'vitest';
import * as apiClient from '@/lib/api/client';

/** Renders a hook with its own query cache and a fake API. No request leaves the test. */
export function setupHook<T>(hook: () => T) {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const api = vi.spyOn(apiClient, 'apiRequest');
  const render = () =>
    renderHook(hook, {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
  const invalidatedKeys = () => invalidate.mock.calls.map(([filters]) => filters?.queryKey);
  return { client, api, render, invalidatedKeys };
}

export const ok = <T,>(data: T, statusCode = 200) => ({ data, statusCode, message: 'OK' });
