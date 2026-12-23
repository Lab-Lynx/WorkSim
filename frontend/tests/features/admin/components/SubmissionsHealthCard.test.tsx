import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SubmissionsHealthCard from '@/features/admin/components/SubmissionsHealthCard';
import { adminOverview } from '../../../helpers/admin';

describe('SubmissionsHealthCard', () => {
  it('shows every status, the slow ones, and the failure rates', () => {
    render(
      <SubmissionsHealthCard
        submissions={adminOverview.submissions}
        failureRates={adminOverview.failureRates}
      />
    );
    const value = (label: string) => screen.getByText(label).nextElementSibling?.textContent;
    expect(value('Evaluating')).toBe('1');
    expect(value('Completed')).toBe('61');
    expect(value('Processing over 15 minutes')).toBe('5');
    expect(value('AI review')).toBe('2%');
    expect(value('Tests (CI)')).toBe('31%');
    expect(value('Payment check')).toBe('0%');
  });
});
