import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCursorPages } from '@/hooks/useCursorPages';
import { ApiError } from '@/lib/api/errors';
import { ok, setupHook } from '../helpers/hooks';

const setup = () =>
  setupHook(() => useCursorPages<{ id: string }>(['list'], '/list', { status: 'open' }));

describe('useCursorPages', () => {
  afterEach(() => vi.restoreAllMocks());

  it('adds the next page to the rows, and stops at the last one', async () => {
    const { api, render } = setup();
    api
      .mockResolvedValueOnce(ok({ items: [{ id: 'a' }, { id: 'b' }], nextCursor: 'b' }))
      .mockResolvedValueOnce(ok({ items: [{ id: 'c' }], nextCursor: null }));
    const { result } = render();
    await waitFor(() => expect(result.current.data).toEqual([{ id: 'a' }, { id: 'b' }]));
    expect(result.current.hasNextPage).toBe(true);

    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(result.current.data).toHaveLength(3));
    expect(result.current.hasNextPage).toBe(false);
    expect(api.mock.calls.map(([, , options]) => options?.query)).toEqual([
      { status: 'open', cursor: undefined },
      { status: 'open', cursor: 'b' },
    ]);
  });

  it('shows the error', async () => {
    const { api, render } = setup();
    api.mockRejectedValue(new ApiError(403, 'x', 'api', undefined, 'ADMIN_ONLY'));
    const { result } = render();
    await waitFor(() => expect(result.current.error?.code).toBe('ADMIN_ONLY'));
  });
});
