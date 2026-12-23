import { act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEnableUser } from '@/features/admin/hooks/useEnableUser';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useEnableUser', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sends the decision and refreshes the list, the detail and the audit log', async () => {
    const { api, render, invalidatedKeys } = setupHook(() => useEnableUser('u1'));
    api.mockResolvedValue(ok({}));
    const { result } = render();

    await act(() => result.current.mutateAsync({}));

    expect(api).toHaveBeenCalledWith('POST', '/admin/users/u1/enable', {
      body: { reason: undefined },
    });
    expect(invalidatedKeys()).toEqual([
      queryKeys.admin.userLists,
      queryKeys.admin.user('u1'),
      queryKeys.admin.auditLogs,
    ]);
  });
});
