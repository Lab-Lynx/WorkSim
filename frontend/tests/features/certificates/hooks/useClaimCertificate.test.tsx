import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useClaimCertificate } from '@/features/certificates/hooks/useClaimCertificate';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

const refreshed = [queryKeys.certificateEligibility, queryKeys.myCertificate];

describe('useClaimCertificate', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sends the name and refreshes both certificate queries', async () => {
    const { api, render, invalidatedKeys } = setupHook(() => useClaimCertificate());
    const certificate = { publicId: 'abc', displayName: 'Abeba Kebede' };
    api.mockResolvedValue(ok({ certificate }, 201));
    const { result } = render();

    const claimed = await act(() => result.current.mutateAsync({ displayName: 'Abeba Kebede' }));

    expect(claimed).toEqual(certificate);
    expect(api).toHaveBeenCalledWith('POST', '/certificates', {
      body: { displayName: 'Abeba Kebede' },
    });
    expect(invalidatedKeys()).toEqual(refreshed);
  });

  it.each(['NOT_ELIGIBLE', 'ALREADY_CERTIFIED'])('refreshes after %s too', async (code) => {
    const { api, render, invalidatedKeys } = setupHook(() => useClaimCertificate());
    api.mockRejectedValue(new ApiError(409, 'No', 'api', undefined, code));
    const { result } = render();

    act(() => result.current.mutate({ displayName: 'Abeba' }));

    await waitFor(() => expect(result.current.error?.code).toBe(code));
    expect(invalidatedKeys()).toEqual(refreshed);
  });
});
