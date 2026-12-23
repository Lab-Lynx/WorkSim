import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import EmailUsageCard from '@/features/admin/components/EmailUsageCard';

describe('EmailUsageCard', () => {
  it('warns from the limit of the server, and not before', () => {
    const { rerender } = render(
      <EmailUsageCard metric={{ sentToday: 179, failedToday: 0, softLimit: 180 }} />
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    rerender(<EmailUsageCard metric={{ sentToday: 180, failedToday: 0, softLimit: 180 }} />);
    expect(screen.getByRole('status')).toHaveTextContent(/close to the email limit/i);
  });
});
