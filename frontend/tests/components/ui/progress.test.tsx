import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Progress } from '@/components/ui/progress';

describe('Progress', () => {
  it('tells its name and value to screen readers', () => {
    render(<Progress label="Tasks" value={2} max={5} valueText="2 of 5 tasks" />);

    const bar = screen.getByRole('progressbar', { name: 'Tasks' });
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuemax', '5');
    expect(bar).toHaveAttribute('aria-valuetext', '2 of 5 tasks');
    expect(bar.firstElementChild).toHaveStyle({ width: '40%' });
  });

  it.each([
    [-4, 0, '0%'],
    [150, 100, '100%'],
    [Number.NaN, 0, '0%'],
  ])('keeps %s inside the bar', (value, now, width) => {
    render(<Progress label="Score" value={value} />);

    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', String(now));
    expect(bar.firstElementChild).toHaveStyle({ width });
  });
});
