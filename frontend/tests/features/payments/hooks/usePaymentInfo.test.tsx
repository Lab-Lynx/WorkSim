import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePaymentInfo } from '@/features/payments/hooks/usePaymentInfo';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

const value = { price: '450.00', currency: 'ETB', freeTicketsTotal: 3, freeTicketsUsed: 1, methods: [] };

describe('usePaymentInfo', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads the data and caches it under its key', async () => {
    const { api, client, render } = setupHook(() => usePaymentInfo());
    api.mockResolvedValue(ok(value));

    const { result } = render();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api).toHaveBeenCalledWith('GET', '/payments/info');
    expect(result.current.data).toEqual(value);
    expect(client.getQueryData(queryKeys.paymentInfo)).toEqual(value);
  });

  it('does not retry a 404', async () => {
    const { api, render } = setupHook(() => usePaymentInfo());
    api.mockRejectedValue(new ApiError(404, 'Not found', 'api'));

    const { result } = render();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.status).toBe(404);
    expect(api).toHaveBeenCalledTimes(1);
  });
});
