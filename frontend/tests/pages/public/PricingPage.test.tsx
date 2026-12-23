import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import PricingPage from '@/pages/public/PricingPage';

describe('PricingPage', () => {
  it('shows three plans, each with its own action', () => {
    render(<PricingPage />, { wrapper: MemoryRouter });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Explore plans for your practice.'
    );
    const link = (name: string) => screen.getByRole('link', { name });
    expect(link('Get the pass')).toHaveAttribute('href', '/billing');
    expect(link('Talk to us')).toHaveAttribute('href', '/contact?topic=team');
    expect(screen.queryByText(/annually/i)).not.toBeInTheDocument();
  });

  it('compares the plans in words, also for screen readers', () => {
    render(<PricingPage />, { wrapper: MemoryRouter });
    const row = screen.getByRole('row', { name: /certificate/i });
    expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
      'No',
      'Yes',
      'Yes',
    ]);
    expect(screen.getByRole('region', { name: 'Plan comparison table' })).toHaveAttribute(
      'tabindex',
      '0'
    );
  });
});
