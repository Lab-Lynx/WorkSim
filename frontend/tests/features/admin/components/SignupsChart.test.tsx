import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SignupsChart from '@/features/admin/components/SignupsChart';
import { adminOverview } from '../../../helpers/admin';

describe('SignupsChart', () => {
  it('has the same numbers in a table for screen readers', () => {
    render(<SignupsChart metric={adminOverview.dailySignups} />);
    const rows = within(screen.getByRole('table', { name: 'Signups per day' })).getAllByRole('row');
    expect(rows.map((row) => row.textContent)).toEqual([
      'DaySignups',
      '2026-11-193',
      '2026-11-200',
    ]);
  });
});
