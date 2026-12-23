import { act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDisableUser } from '@/features/admin/hooks/useDisableUser';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useDisableUser', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sends the decision and refreshes the list, the detail and the audit log', async () => {
    const { api, render, invalidatedKeys } = setupHook(() => useDisableUser('u1'));
    api.mockResolvedValue(ok({}));
    const { result } = render();

    await act(() => result.current.mutateAsync({ reason: 'Spam account' }));

    expect(api).toHaveBeenCalledWith('POST', '/admin/users/u1/disable', {
      body: { reason: 'Spam account' },
    });
    expect(invalidatedKeys()).toEqual([
      queryKeys.admin.userLists,
      queryKeys.admin.user('u1'),
      queryKeys.admin.auditLogs,
    ]);
  });
});
