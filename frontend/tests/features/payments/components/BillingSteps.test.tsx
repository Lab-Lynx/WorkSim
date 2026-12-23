import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import BillingSteps from '@/features/payments/components/BillingSteps';

describe('BillingSteps', () => {
  it('shows the four steps, and where the user is', () => {
    render(<BillingSteps current="send" />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[1]).toHaveTextContent('Send the exact amount');
  });
});
