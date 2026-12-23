import { act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useRejectPayment } from '@/features/admin/hooks/useRejectPayment';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useRejectPayment', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sends the decision and refreshes the list, the detail and the audit log', async () => {
    const { api, render, invalidatedKeys } = setupHook(() => useRejectPayment('p1'));
    api.mockResolvedValue(ok({}));
    const { result } = render();

    await act(() => result.current.mutateAsync({ reason: 'No money arrived' }));

    expect(api).toHaveBeenCalledWith('POST', '/admin/payments/p1/reject', {
      body: { reason: 'No money arrived' },
    });
    expect(invalidatedKeys()).toEqual([
      queryKeys.admin.paymentLists,
      queryKeys.admin.payment('p1'),
      queryKeys.admin.auditLogs,
    ]);
  });
});
