import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MetricCard, { Figure } from '@/features/admin/components/MetricCard';

describe('MetricCard', () => {
  it('shows the value, or the error of only this card', () => {
    const { rerender } = render(
      <MetricCard title="Passes" metric={{ active: 3 }}>
        {({ active }) => <Figure label="Active" value={active} />}
      </MetricCard>
    );
    expect(screen.getByText('3')).toBeInTheDocument();

    rerender(
      <MetricCard<{ active: number }> title="Passes" metric={{ error: 'Could not load' }}>
        {({ active }) => <Figure label="Active" value={active} />}
      </MetricCard>
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load');
    expect(screen.queryByText('Active')).not.toBeInTheDocument();
  });
});
