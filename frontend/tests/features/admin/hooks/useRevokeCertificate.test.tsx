import { act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useRevokeCertificate } from '@/features/admin/hooks/useRevokeCertificate';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useRevokeCertificate', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sends the decision and refreshes the list, the detail and the audit log', async () => {
    const { api, render, invalidatedKeys } = setupHook(() => useRevokeCertificate('c1', 'u1'));
    api.mockResolvedValue(ok({}));
    const { result } = render();

    await act(() => result.current.mutateAsync({ reason: 'Copied work' }));

    expect(api).toHaveBeenCalledWith('POST', '/admin/certificates/c1/revoke', {
      body: { reason: 'Copied work' },
    });
    expect(invalidatedKeys()).toEqual([
      queryKeys.admin.userLists,
      queryKeys.admin.user('u1'),
      queryKeys.admin.auditLogs,
    ]);
  });
});
