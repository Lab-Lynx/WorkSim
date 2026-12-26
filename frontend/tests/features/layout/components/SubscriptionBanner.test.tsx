import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SubscriptionBanner } from '@/features/layout/components/SubscriptionBanner';
import { useSubscription } from '@/hooks/billing/useSubscription';

vi.mock('@/hooks/billing/useSubscription', () => ({ useSubscription: vi.fn() }));

const DAY = 24 * 60 * 60 * 1000;
const setup = (days: number, hasAccess: boolean) => {
  vi.mocked(useSubscription).mockReturnValue({
    data: {
      subscription: {
        id: 's1',
        status: 'active',
        currentPeriodEnd: new Date(Date.now() + days * DAY).toISOString(),
        canceledAt: null,
      },
      hasAccess,
    },
  } as unknown as ReturnType<typeof useSubscription>);
  return render(<SubscriptionBanner />, { wrapper: MemoryRouter });
};

describe('SubscriptionBanner', () => {
  beforeEach(() => vi.clearAllMocks());

  it('is quiet for a new user and for a long pass', () => {
    expect(setup(8, true).container).toBeEmptyDOMElement();

    vi.mocked(useSubscription).mockReturnValue({
      data: { subscription: null, hasAccess: false },
    } as unknown as ReturnType<typeof useSubscription>);
    expect(render(<SubscriptionBanner />, { wrapper: MemoryRouter }).container).toBeEmptyDOMElement();
  });

  it('warns in the last 7 days', () => {
    setup(6, true);
    expect(screen.getByRole('status')).toHaveTextContent(/^Your pass ends on /);
    expect(screen.getByRole('link', { name: 'Renew' })).toHaveAttribute('href', '/billing');
  });

  it('says that nothing is lost after the end', () => {
    setup(-1, false);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Your pass has ended. Your tickets, history and certificate are still here.'
    );
    expect(screen.getByRole('link', { name: 'Renew' })).toBeInTheDocument();
  });
});
