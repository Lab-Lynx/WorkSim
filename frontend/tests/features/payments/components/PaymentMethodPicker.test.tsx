import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PaymentMethodPicker from '@/features/payments/components/PaymentMethodPicker';
import type { PayeeAccount, PaymentMethodInfo } from '@/types';

const accounts: PayeeAccount[] = [
  { id: 'acc-1', label: 'CBE main', holderName: 'WorkSim PLC', value: '1000123456789' },
  { id: 'acc-2', label: 'CBE second', holderName: 'WorkSim PLC', value: '1000987654321' },
];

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
    expect(onChoose).toHaveBeenCalledExactlyOnceWith('telebirr', null);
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

  it('shows only the methods the server opened, whichever bank they are', () => {
    render(
      <PaymentMethodPicker
        {...props}
        methods={[
          { method: 'dashen', enabled: true, payee: null },
          { method: 'awash', enabled: false, payee: null },
        ]}
      />
    );
    expect(screen.getByRole('button', { name: 'Pay with Dashen Bank' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pay with Awash Bank' })).not.toBeInTheDocument();
  });

  it('asks nothing when a method has one account', () => {
    render(
      <PaymentMethodPicker
        {...props}
        methods={[{ method: 'cbe', enabled: true, payee: null, accounts: [accounts[0]] }]}
      />
    );
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('pays into the first account unless the user picks another', () => {
    const onChoose = vi.fn();
    render(
      <PaymentMethodPicker
        {...props}
        methods={[{ method: 'cbe', enabled: true, payee: null, accounts }]}
        onChoose={onChoose}
      />
    );

    const select = screen.getByRole('combobox', { name: 'CBE account' });
    expect(select).toHaveValue('acc-1');

    fireEvent.click(screen.getByRole('button', { name: 'Pay with CBE' }));
    expect(onChoose).toHaveBeenCalledExactlyOnceWith('cbe', 'acc-1');

    fireEvent.change(select, { target: { value: 'acc-2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pay with CBE' }));
    expect(onChoose).toHaveBeenLastCalledWith('cbe', 'acc-2');
  });
});
