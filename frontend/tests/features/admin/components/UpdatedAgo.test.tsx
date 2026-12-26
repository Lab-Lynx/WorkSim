import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import UpdatedAgo from '@/features/admin/components/UpdatedAgo';

describe('UpdatedAgo', () => {
  afterEach(() => vi.useRealTimers());

  it('counts the seconds', () => {
    vi.useFakeTimers({ now: 10_000 });
    render(<UpdatedAgo updatedAt={9_000} />);
    expect(screen.getByText('Updated 1 second ago')).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(11_000));
    expect(screen.getByText('Updated 12 seconds ago')).toBeInTheDocument();
  });
});
