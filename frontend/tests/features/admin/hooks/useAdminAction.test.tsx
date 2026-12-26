import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAdminAction } from '@/features/admin/hooks/useAdminAction';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { setupHook } from '../../../helpers/hooks';

describe('useAdminAction', () => {
  afterEach(() => vi.restoreAllMocks());

  it('refreshes after ALREADY_DECIDED, and does not send the decision twice', async () => {
    const { api, render, invalidatedKeys } = setupHook(() =>
      useAdminAction<void>('/admin/x', () => ({}), [queryKeys.admin.paymentLists])
    );
    api.mockRejectedValue(new ApiError(409, 'Already', 'api', undefined, 'ALREADY_DECIDED'));
    const { result } = render();

    act(() => result.current.mutate());

    await waitFor(() => expect(result.current.error?.code).toBe('ALREADY_DECIDED'));
    expect(api).toHaveBeenCalledTimes(1);
    expect(invalidatedKeys()).toEqual([queryKeys.admin.paymentLists, queryKeys.admin.auditLogs]);
  });
});
