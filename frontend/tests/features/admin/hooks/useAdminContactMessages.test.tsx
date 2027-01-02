import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAdminContactMessages } from '@/features/admin/hooks/useAdminContactMessages';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useAdminContactMessages', () => {
  afterEach(() => vi.restoreAllMocks());

  it('asks the admin endpoint and keeps its own cache key', async () => {
    const { api, client, render } = setupHook(() => useAdminContactMessages());
    api.mockResolvedValue(ok({ items: [{ id: 'c1' }], nextCursor: null }));

    const { result } = render();

    await waitFor(() => expect(result.current.data).toEqual([{ id: 'c1' }]));
    expect(api).toHaveBeenCalledWith('GET', '/admin/contact-messages', {
      query: { cursor: undefined },
    });
    expect(client.getQueryState(queryKeys.admin.contactMessages)).toBeDefined();
    expect(client.getQueryState(queryKeys.admin.feedback)).toBeUndefined();
  });
});
