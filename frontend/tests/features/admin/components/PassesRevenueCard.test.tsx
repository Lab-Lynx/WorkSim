import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PassesRevenueCard from '@/features/admin/components/PassesRevenueCard';
import { adminOverview } from '../../../helpers/admin';

describe('PassesRevenueCard', () => {
  it('shows passes and revenue, and one can fail alone', () => {
    const { rerender } = render(
      <PassesRevenueCard passes={adminOverview.passes} revenue={adminOverview.revenue} />
    );
    expect(screen.getByText('5,400.50 ETB')).toBeInTheDocument();
    expect(screen.getByText('11')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();

    rerender(<PassesRevenueCard passes={{ error: 'No passes' }} revenue={adminOverview.revenue} />);
    expect(screen.getByRole('alert')).toHaveTextContent('No passes');
    expect(screen.getByText('5,400.50 ETB')).toBeInTheDocument();
  });
});
