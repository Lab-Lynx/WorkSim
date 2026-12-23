import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ReferenceForm from '@/features/payments/components/ReferenceForm';

const type = (value: string) =>
  fireEvent.change(screen.getByLabelText('Transaction reference'), { target: { value } });
const send = () => fireEvent.click(screen.getByRole('button', { name: 'Verify payment' }));

describe('ReferenceForm', () => {
  it('removes spaces and keeps big and small letters', async () => {
    const onSubmit = vi.fn();
    render(<ReferenceForm isPending={false} error={null} onSubmit={onSubmit} />);
    type(' ft26 aBc123 ');
    send();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledExactlyOnceWith('ft26aBc123'));
  });

  it('does not send a reference that cannot be right', async () => {
    const onSubmit = vi.fn();
    render(<ReferenceForm isPending={false} error={null} onSubmit={onSubmit} />);
    type('12-3');
    send();
    expect(await screen.findByRole('alert')).toHaveTextContent('6 to 40 letters and numbers');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('cannot be sent twice while the check runs', () => {
    render(<ReferenceForm isPending error={null} onSubmit={vi.fn()} />);
    expect(screen.getByRole('button', { name: /checking/i })).toBeDisabled();
    expect(screen.getByLabelText('Transaction reference')).toHaveAttribute('readonly');
  });

  it('shows a general error above the form, not on the field', () => {
    render(
      <ReferenceForm
        isPending={false}
        error={{ message: 'Too many tries.', target: 'banner' }}
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Too many tries.');
    expect(screen.getByLabelText('Transaction reference')).not.toHaveAttribute('aria-invalid');
  });
});
