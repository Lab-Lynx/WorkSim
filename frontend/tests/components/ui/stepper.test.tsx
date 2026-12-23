import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Stepper } from '@/components/ui/stepper';

const steps = [
  { id: 'plan', label: 'See the price' },
  { id: 'pay', label: 'Send the money' },
  { id: 'check', label: 'Check the payment' },
];

describe('Stepper', () => {
  it('marks the current step, and says which steps are done', () => {
    render(<Stepper label="Payment steps" steps={steps} current={1} />);

    const items = within(screen.getByRole('list', { name: 'Payment steps' })).getAllByRole(
      'listitem'
    );
    expect(items[0]).toHaveTextContent('(done)');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[1]).not.toHaveTextContent('(done)');
    expect(items[2]).not.toHaveAttribute('aria-current');
  });

  it('has no current step when all steps are done', () => {
    render(<Stepper label="Payment steps" steps={steps} current={steps.length} />);

    expect(screen.getAllByText('(done)')).toHaveLength(3);
    expect(document.querySelector('[aria-current]')).toBeNull();
  });
});
