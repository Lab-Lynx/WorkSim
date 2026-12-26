import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCertificateEligibility } from '@/features/certificates/hooks/useCertificateEligibility';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

const value = { eligible: false, tasksDone: 2, tasksRequired: 5, missing: ['Finish 3 more tasks'] };

describe('useCertificateEligibility', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads the data and caches it under its key', async () => {
    const { api, client, render } = setupHook(() => useCertificateEligibility());
    api.mockResolvedValue(ok(value));

    const { result } = render();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api).toHaveBeenCalledWith('GET', '/certificates/eligibility');
    expect(result.current.data).toEqual(value);
    expect(client.getQueryData(queryKeys.certificateEligibility)).toEqual(value);
  });

  it('does not retry a 404', async () => {
    const { api, render } = setupHook(() => useCertificateEligibility());
    api.mockRejectedValue(new ApiError(404, 'Not found', 'api'));

    const { result } = render();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.status).toBe(404);
    expect(api).toHaveBeenCalledTimes(1);
  });
});
