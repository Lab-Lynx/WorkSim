import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import FunnelCard from '@/features/admin/components/FunnelCard';
import { adminOverview } from '../../../helpers/admin';

describe('FunnelCard', () => {
  it('shows eight stages in order, with the share of the step before', () => {
    render(<FunnelCard metric={adminOverview.funnel} />);
    const items = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(items).toHaveLength(8);
    expect(items[0]).toBe('100Registered');
    expect(items[1]).toBe('80Verified email80% of the step before');
    expect(items[7]).toBe('4Certified33% of the step before');
  });
});
