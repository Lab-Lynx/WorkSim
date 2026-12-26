import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAcceptTerms } from '@/features/terms/hooks/useAcceptTerms';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { useAuthStore } from '@/store/auth.store';
import { ok, setupHook } from '../../../helpers/hooks';

const user = { id: 'u1', name: 'Abeba', email: 'a@example.com', termsVersion: '2026-11-01' };

describe('useAcceptTerms', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useAuthStore.getState().clearAuth();
  });

  it('sends the version and saves the returned user', async () => {
    const { api, client, render } = setupHook(() => useAcceptTerms());
    api.mockResolvedValue(ok({ user }));
    const { result } = render();

    await act(() => result.current.mutateAsync('2026-11-01'));

    expect(api).toHaveBeenCalledWith('POST', '/users/me/accept-terms', {
      body: { version: '2026-11-01' },
    });
    expect(client.getQueryData(queryKeys.me)).toEqual(user);
    expect(useAuthStore.getState().user).toEqual(user);
  });

  it('changes nothing when the server refuses the version', async () => {
    const { api, client, render } = setupHook(() => useAcceptTerms());
    api.mockRejectedValue(new ApiError(400, 'x', 'api', undefined, 'INVALID_TERMS_VERSION'));
    const { result } = render();

    act(() => result.current.mutate('old'));

    await waitFor(() => expect(result.current.error?.code).toBe('INVALID_TERMS_VERSION'));
    expect(client.getQueryData(queryKeys.me)).toBeUndefined();
  });
});
