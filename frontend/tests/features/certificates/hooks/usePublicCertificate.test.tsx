import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePublicCertificate } from '@/features/certificates/hooks/usePublicCertificate';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

const value = { status: 'valid', displayName: 'Abeba' };

describe('usePublicCertificate', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads the data and caches it under its key', async () => {
    const { api, client, render } = setupHook(() => usePublicCertificate('abc_1'));
    api.mockResolvedValue(ok(value));

    const { result } = render();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api).toHaveBeenCalledWith('GET', '/public/certificates/abc_1', { skipAuthRefresh: true });
    expect(result.current.data).toEqual(value);
    expect(client.getQueryData(queryKeys.publicCertificate('abc_1'))).toEqual(value);
  });

  it('does not retry a 404', async () => {
    const { api, render } = setupHook(() => usePublicCertificate('abc_1'));
    api.mockRejectedValue(new ApiError(404, 'Not found', 'api'));

    const { result } = render();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.status).toBe(404);
    expect(api).toHaveBeenCalledTimes(1);
  });
});
