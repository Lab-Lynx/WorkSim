import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAdminPayment } from '@/features/admin/hooks/useAdminPayment';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useAdminPayment', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads one payment', async () => {
    const { api, client, render } = setupHook(() => useAdminPayment('id-1'));
    api.mockResolvedValue(ok({ payment: { id: 'id-1' } }));

    const { result } = render();

    await waitFor(() => expect(result.current.data).toEqual({ id: 'id-1' }));
    expect(api).toHaveBeenCalledWith('GET', '/admin/payments/id-1');
    expect(client.getQueryData(queryKeys.admin.payment('id-1'))).toEqual({ id: 'id-1' });
  });

  it('gives a 404 to the page without a retry', async () => {
    const { api, render } = setupHook(() => useAdminPayment('gone'));
    api.mockRejectedValue(new ApiError(404, 'Not found', 'api'));

    const { result } = render();

    await waitFor(() => expect(result.current.error?.status).toBe(404));
    expect(api).toHaveBeenCalledTimes(1);
  });
});
