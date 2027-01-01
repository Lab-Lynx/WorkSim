import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCreateIntent } from '@/features/payments/hooks/useCreateIntent';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

const intent = { id: 'i1', method: 'telebirr', status: 'pending' };

describe('useCreateIntent', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([201, 200])('caches the intent when the server answers %i', async (status) => {
    const { api, client, render } = setupHook(() => useCreateIntent());
    api.mockResolvedValue(ok({ intent }, status));
    const { result } = render();

    await act(() => result.current.mutateAsync({ method: 'telebirr', payeeAccountId: null }));

    expect(api).toHaveBeenCalledWith('POST', '/payments/intents', { body: { method: 'telebirr' } });
    expect(client.getQueryData(queryKeys.currentIntent)).toEqual(intent);
  });

  it('asks for the account the user chose, and leaves it out when they chose none', async () => {
    const { api, render } = setupHook(() => useCreateIntent());
    api.mockResolvedValue(ok({ intent }, 201));
    const { result } = render();

    await act(() => result.current.mutateAsync({ method: 'dashen', payeeAccountId: 'acc-2' }));

    expect(api).toHaveBeenCalledWith('POST', '/payments/intents', {
      body: { method: 'dashen', payeeAccountId: 'acc-2' },
    });
  });

  it('caches nothing and does not retry after an error', async () => {
    const { api, client, render } = setupHook(() => useCreateIntent());
    api.mockRejectedValue(new ApiError(404, 'Not available', 'api', undefined, 'PROVIDER_DISABLED'));
    const { result } = render();

    act(() => result.current.mutate({ method: 'cbe' }));

    await waitFor(() => expect(result.current.error?.code).toBe('PROVIDER_DISABLED'));
    expect(client.getQueryData(queryKeys.currentIntent)).toBeUndefined();
    expect(api).toHaveBeenCalledTimes(1);
  });
});
