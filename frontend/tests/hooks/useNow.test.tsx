import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useNow } from '@/hooks/useNow';

describe('useNow', () => {
  afterEach(() => vi.useRealTimers());

  it('gives a new time on every tick, and stops when the part is gone', () => {
    vi.useFakeTimers({ now: 1_000 });
    const { result, unmount } = renderHook(() => useNow(500));
    expect(result.current).toBe(1_000);

    act(() => void vi.advanceTimersByTime(500));
    expect(result.current).toBe(1_500);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
