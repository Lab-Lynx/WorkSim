import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAdminUsers } from '@/features/admin/hooks/useAdminUsers';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useAdminUsers', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['everyone', () => useAdminUsers('  '), '/admin/users', { q: undefined }, queryKeys.admin.users('')],
    ['search', () => useAdminUsers(' abeba '), '/admin/users', { q: 'abeba' }, queryKeys.admin.users('abeba')],
  ])('asks with the right filter: %j', async (_name, hook, path, query, key) => {
    const { api, client, render } = setupHook(hook);
    api.mockResolvedValue(ok({ items: [{ id: 'a' }], nextCursor: null }));

    const { result } = render();

    await waitFor(() => expect(result.current.data).toEqual([{ id: 'a' }]));
    expect(api).toHaveBeenCalledWith('GET', path, { query: { ...query, cursor: undefined } });
    expect(client.getQueryState(key)).toBeDefined();
  });
});
