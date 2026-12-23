import { act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useApprovePayment } from '@/features/admin/hooks/useApprovePayment';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useApprovePayment', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sends the decision and refreshes the list, the detail and the audit log', async () => {
    const { api, render, invalidatedKeys } = setupHook(() => useApprovePayment('p1'));
    api.mockResolvedValue(ok({}));
    const { result } = render();

    await act(() => result.current.mutateAsync({ note: '' }));

    expect(api).toHaveBeenCalledWith('POST', '/admin/payments/p1/approve', {
      body: { note: undefined },
    });
    expect(invalidatedKeys()).toEqual([
      queryKeys.admin.paymentLists,
      queryKeys.admin.payment('p1'),
      queryKeys.admin.auditLogs,
    ]);
  });
});
