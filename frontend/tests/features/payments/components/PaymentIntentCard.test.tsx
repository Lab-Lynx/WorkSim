import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PaymentIntentCard from '@/features/payments/components/PaymentIntentCard';
import type { PaymentIntent } from '@/types';

const intent: PaymentIntent = {
  id: 'i1',
  code: 'WS-7K2',
  method: 'telebirr',
  amount: '450.00',
  currency: 'ETB',
  status: 'open',
  expiresAt: '2026-11-20T10:01:05.000Z',
  payee: { name: 'WorkSim PLC', account: '0911000000' },
};

describe('PaymentIntentCard', () => {
  beforeEach(() => vi.useFakeTimers({ now: Date.parse('2026-11-20T10:00:00.000Z') }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows what to send, and copies the plain amount for the bank app', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    render(<PaymentIntentCard intent={intent} onExpire={vi.fn()} />);

    expect(screen.getByText('450 ETB')).toBeInTheDocument();
    expect(screen.getByText('0911000000')).toBeInTheDocument();
    expect(screen.getByText(/exact amount with Telebirr/)).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Copy amount' })));
    expect(writeText).toHaveBeenCalledWith('450.00');
  });

  it('counts down, and tells the page when the time is over', () => {
    const onExpire = vi.fn();
    render(<PaymentIntentCard intent={intent} onExpire={onExpire} />);
    expect(screen.getByText('1:05')).toBeInTheDocument();

    act(() => void vi.advanceTimersByTime(5_000));
    expect(screen.getByText('1:00')).toBeInTheDocument();
    expect(onExpire).not.toHaveBeenCalled();

    act(() => void vi.advanceTimersByTime(60_000));
    expect(onExpire).toHaveBeenCalledOnce();
  });
});
