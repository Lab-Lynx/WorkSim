import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PassStatusCard from '@/features/payments/components/PassStatusCard';
import type { PaymentInfo } from '@/types';

const info: PaymentInfo = {
  price: '450.00',
  currency: 'ETB',
  durationDays: 30,
  freeTicketsTotal: 3,
  freeTicketsUsed: 3,
  methods: [],
  supportEmail: null,
  activePassEndsAt: null,
};
const active = { ...info, activePassEndsAt: '2026-12-20T10:00:00.000Z' };

describe('PassStatusCard', () => {
  it('shows the end date, and starts a renewal', () => {
    const onRenew = vi.fn();
    render(<PassStatusCard info={active} onRenew={onRenew} />);
    expect(screen.getByText(/active until 20 Dec 2026/)).toBeInTheDocument();
    expect(screen.getByText(/Renew for 450 ETB. 30 days are added/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Renew' }));
    expect(onRenew).toHaveBeenCalledOnce();
  });

  it('shows no price when the server did not send one', () => {
    render(<PassStatusCard info={{ ...active, price: null }} onRenew={vi.fn()} />);
    expect(screen.queryByText(/ETB/)).not.toBeInTheDocument();
  });

  it('counts the free tickets when there is no pass', () => {
    const { rerender } = render(
      <PassStatusCard info={{ ...info, freeTicketsUsed: 1 }} onRenew={null} />
    );
    expect(screen.getByText('You have 2 of 3 free tickets left.')).toBeInTheDocument();
    rerender(<PassStatusCard info={info} onRenew={null} />);
    expect(screen.getByText(/you used all your free tickets/i)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
