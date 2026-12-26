import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSendFeedback } from '@/features/feedback/hooks/useSendFeedback';
import { ApiError } from '@/lib/api/errors';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useSendFeedback', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sends the message and the page, and leaves the cache alone', async () => {
    const { api, render, invalidatedKeys } = setupHook(() => useSendFeedback());
    api.mockResolvedValue(ok({ received: true }, 201));
    const { result } = render();

    await act(() => result.current.mutateAsync({ message: 'Nice', page: '/billing' }));

    expect(api).toHaveBeenCalledWith('POST', '/feedback', {
      body: { message: 'Nice', page: '/billing' },
    });
    expect(invalidatedKeys()).toEqual([]);
  });

  it('shows the error and does not send twice', async () => {
    const { api, render } = setupHook(() => useSendFeedback());
    api.mockRejectedValue(new ApiError(500, 'Broken', 'api'));
    const { result } = render();

    act(() => result.current.mutate({ message: 'Nice' }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(api).toHaveBeenCalledTimes(1);
  });
});
