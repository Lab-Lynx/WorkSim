import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAdminPayments } from '@/features/admin/hooks/useAdminPayments';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useAdminPayments', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['default', () => useAdminPayments(), '/admin/payments', { status: 'under_review' }, queryKeys.admin.payments('under_review')],
    ['chosen', () => useAdminPayments('succeeded'), '/admin/payments', { status: 'succeeded' }, queryKeys.admin.payments('succeeded')],
  ])('asks with the right filter: %j', async (_name, hook, path, query, key) => {
    const { api, client, render } = setupHook(hook);
    api.mockResolvedValue(ok({ items: [{ id: 'a' }], nextCursor: null }));

    const { result } = render();

    await waitFor(() => expect(result.current.data).toEqual([{ id: 'a' }]));
    expect(api).toHaveBeenCalledWith('GET', path, { query: { ...query, cursor: undefined } });
    expect(client.getQueryState(key)).toBeDefined();
  });
});
