import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAuditLog } from '@/features/admin/hooks/useAuditLog';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useAuditLog', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['all', () => useAuditLog(), '/admin/audit-log', { action: undefined }, queryKeys.admin.auditLog('')],
    ['one action', () => useAuditLog('user.disable'), '/admin/audit-log', { action: 'user.disable' }, queryKeys.admin.auditLog('user.disable')],
  ])('asks with the right filter: %j', async (_name, hook, path, query, key) => {
    const { api, client, render } = setupHook(hook);
    api.mockResolvedValue(ok({ items: [{ id: 'a' }], nextCursor: null }));

    const { result } = render();

    await waitFor(() => expect(result.current.data).toEqual([{ id: 'a' }]));
    expect(api).toHaveBeenCalledWith('GET', path, { query: { ...query, cursor: undefined } });
    expect(client.getQueryState(key)).toBeDefined();
  });
});
