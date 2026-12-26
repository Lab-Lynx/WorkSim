import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import UpdatedAgo from '@/features/admin/components/UpdatedAgo';

describe('UpdatedAgo', () => {
  afterEach(() => vi.useRealTimers());

  it('shows a coarse, friendly freshness label', () => {
    vi.useFakeTimers({ now: 100_000 });
    render(<UpdatedAgo updatedAt={99_000} />);
    expect(screen.getByText('Updated just now')).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(130_000));
    expect(screen.getByText('Updated 2m ago')).toBeInTheDocument();
  });
});
