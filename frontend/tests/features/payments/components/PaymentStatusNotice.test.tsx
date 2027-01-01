import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import PaymentStatusNotice from '@/features/payments/components/PaymentStatusNotice';

describe('PaymentStatusNotice', () => {
  it.each([
    ['verifying', 'Checking your payment. This can take a few seconds.'],
    [
      'under_review',
      'We could not check this automatically. We will review it by hand and email you.',
    ],
    [
      'expired',
      'This payment request expired. Create a new one. If you already paid, keep your reference and email worksim.support@gmail.com.',
    ],
  ] as const)('says the exact words for %s', (kind, text) => {
    render(<PaymentStatusNotice kind={kind} />, { wrapper: MemoryRouter });
    expect(screen.getByRole('status')).toHaveTextContent(text);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows the end date after a payment', () => {
    render(<PaymentStatusNotice kind="succeeded" passEndsAt="2026-12-20T10:00:00.000Z" />, {
      wrapper: MemoryRouter,
    });
    expect(screen.getByText('Your pass is active until 20 Dec 2026.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to dashboard' })).toBeInTheDocument();
  });
});
