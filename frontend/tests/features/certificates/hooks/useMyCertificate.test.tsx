import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMyCertificate } from '@/features/certificates/hooks/useMyCertificate';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

const value = { status: 'valid', displayName: 'Abeba' };

describe('useMyCertificate', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads the data and caches it under its key', async () => {
    const { api, client, render } = setupHook(() => useMyCertificate());
    api.mockResolvedValue(ok({ certificate: value }));

    const { result } = render();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api).toHaveBeenCalledWith('GET', '/certificates/me');
    expect(result.current.data).toEqual(value);
    expect(client.getQueryData(queryKeys.myCertificate)).toEqual(value);
  });

  it('does not retry a 404', async () => {
    const { api, render } = setupHook(() => useMyCertificate());
    api.mockRejectedValue(new ApiError(404, 'Not found', 'api'));

    const { result } = render();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.status).toBe(404);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('gives null when there is none', async () => {
    const { api, render } = setupHook(() => useMyCertificate());
    api.mockResolvedValue(ok({ certificate: null }));

    const { result } = render();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });
});
