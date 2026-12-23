import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSignInProviders } from '@/features/auth/hooks/useSignInProviders';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useSignInProviders', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads the list of providers', async () => {
    const { api, render } = setupHook(() => useSignInProviders());
    api.mockResolvedValue(ok({ providers: ['google'] }));
    const { result } = render();

    await waitFor(() => expect(result.current.data).toEqual(['google']));
    expect(api).toHaveBeenCalledWith('GET', '/auth/providers');
  });
});
