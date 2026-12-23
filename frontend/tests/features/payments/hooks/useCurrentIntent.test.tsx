import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCurrentIntent } from '@/features/payments/hooks/useCurrentIntent';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

const value = { id: 'i1', method: 'cbe', status: 'pending' };

describe('useCurrentIntent', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads the data and caches it under its key', async () => {
    const { api, client, render } = setupHook(() => useCurrentIntent());
    api.mockResolvedValue(ok({ intent: value }));

    const { result } = render();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api).toHaveBeenCalledWith('GET', '/payments/intents/current');
    expect(result.current.data).toEqual(value);
    expect(client.getQueryData(queryKeys.currentIntent)).toEqual(value);
  });

  it('does not retry a 404', async () => {
    const { api, render } = setupHook(() => useCurrentIntent());
    api.mockRejectedValue(new ApiError(404, 'Not found', 'api'));

    const { result } = render();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.status).toBe(404);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('gives null when there is none', async () => {
    const { api, render } = setupHook(() => useCurrentIntent());
    api.mockResolvedValue(ok({ intent: null }));

    const { result } = render();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it('asks again when the user comes back from the bank app', async () => {
    const { api, render } = setupHook(() => useCurrentIntent());
    api.mockResolvedValue(ok({ intent: value }));
    render();
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));

    window.dispatchEvent(new Event('visibilitychange'));

    await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
  });
});
