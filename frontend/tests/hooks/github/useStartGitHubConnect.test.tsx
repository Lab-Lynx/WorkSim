import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useStartGitHubConnect } from '@/hooks/github/useStartGitHubConnect';
import { ApiError } from '@/lib/api/errors';
import { ok, setupHook } from '../../helpers/hooks';

describe('useStartGitHubConnect', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('leaves the page, and stays busy until the browser is gone', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    const { api, render } = setupHook(() => useStartGitHubConnect());
    api.mockResolvedValue(ok({ authorizeUrl: 'https://github.com/x' }));
    const { result } = render();

    await act(() => result.current.connect());

    expect(assign).toHaveBeenCalledWith('https://github.com/x');
    expect(result.current.isConnecting).toBe(true);
  });

  it('shows the error and can start again', async () => {
    const { api, render } = setupHook(() => useStartGitHubConnect());
    api.mockRejectedValue(new ApiError(503, 'Down', 'api'));
    const { result } = render();

    await act(() => result.current.connect());

    await waitFor(() => expect(result.current.error?.status).toBe(503));
    expect(result.current.isConnecting).toBe(false);
  });
});
