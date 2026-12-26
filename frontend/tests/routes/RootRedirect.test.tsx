import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import RootRedirect from '@/routes/RootRedirect';
import { ok } from '../helpers/hooks';

const show = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })}
    >
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<RootRedirect>Landing</RootRedirect>} />
          <Route path="/dashboard" element="Dashboard" />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );

describe('RootRedirect (#656)', () => {
  let api: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    api = vi.spyOn(apiClient, 'apiRequest');
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows the landing page at once, before the server answers', () => {
    api.mockReturnValue(new Promise(() => {}));
    show();
    expect(screen.getByText('Landing')).toBeInTheDocument();
  });

  it('sends a signed-in user to the dashboard', async () => {
    api.mockResolvedValue(ok({ user: { id: 'u1' } }));
    show();
    expect(await screen.findByText('Dashboard')).toBeInTheDocument();
  });

  it.each([new ApiError(401, 'x', 'api'), new ApiError(0, 'x', 'network')])(
    'keeps the landing page after an error (%#)',
    async (error) => {
      api.mockRejectedValue(error);
      show();
      await waitFor(() => expect(api).toHaveBeenCalled());
      expect(screen.getByText('Landing')).toBeInTheDocument();
    }
  );
});
