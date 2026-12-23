import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isMetricError, useAdminOverview } from '@/features/admin/hooks/useAdminOverview';
import { ok, setupHook } from '../../../helpers/hooks';

describe('useAdminOverview', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('asks for the range and refreshes every 30 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const overview = { passes: { active: 2, endingIn7Days: 1 }, email: { error: 'Broken' } };
    const { api, render } = setupHook(() => useAdminOverview({ from: '2026-11-01' }));
    api.mockResolvedValue(ok(overview));

    const { result } = render();

    await waitFor(() => expect(result.current.data).toEqual(overview));
    expect(api).toHaveBeenCalledWith('GET', '/admin/overview', {
      query: { from: '2026-11-01', to: undefined },
    });

    await vi.advanceTimersByTimeAsync(30_000);
    expect(api).toHaveBeenCalledTimes(2);
  });

  it('tells a failed metric from a good one', () => {
    expect(isMetricError({ error: 'Broken' })).toBe(true);
    expect(isMetricError({ active: 1 })).toBe(false);
    expect(isMetricError([])).toBe(false);
  });
});
