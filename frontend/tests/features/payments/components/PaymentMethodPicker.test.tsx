import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PaymentMethodPicker from '@/features/payments/components/PaymentMethodPicker';
import type { PaymentMethodInfo } from '@/types';

const methods: PaymentMethodInfo[] = [
  { method: 'cbe', enabled: true, payee: null },
  { method: 'telebirr', enabled: true, payee: null },
];
const props = { methods, pendingMethod: null, disabledReason: null, onChoose: vi.fn() };

describe('PaymentMethodPicker', () => {
  it('gives the chosen method', () => {
    const onChoose = vi.fn();
    render(<PaymentMethodPicker {...props} onChoose={onChoose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pay with Telebirr' }));
    expect(onChoose).toHaveBeenCalledExactlyOnceWith('telebirr');
  });

  it('blocks both buttons while one request is on its way', () => {
    render(<PaymentMethodPicker {...props} pendingMethod="cbe" />);
    expect(screen.getByRole('button', { name: /opening your request/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Pay with Telebirr' })).toBeDisabled();
  });

  it('shows the reason when nobody can pay', () => {
    render(<PaymentMethodPicker {...props} disabledReason="Verify your email." />);
    expect(screen.getByRole('button', { name: 'Pay with CBE' })).toBeDisabled();
    expect(screen.getByText('Verify your email.')).toBeInTheDocument();
  });

  it('tells the user what to do when no method is open', () => {
    render(<PaymentMethodPicker {...props} methods={[]} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText(/payments are not open right now/i)).toBeInTheDocument();
  });
});
