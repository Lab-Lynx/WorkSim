import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PAYMENT_NOTE, PLANS } from '@/content/plans';
import PlanCards from '@/features/landing/components/PlanCards';

describe('PlanCards', () => {
  it('renders all three pricing plans with their actions and popular badge', () => {
    render(
      <MemoryRouter>
        <PlanCards />
      </MemoryRouter>
    );

    for (const plan of PLANS) {
      expect(screen.getByRole('heading', { name: plan.name })).toBeInTheDocument();
      expect(screen.getByText(plan.price)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: plan.action.label })).toHaveAttribute(
        'href',
        plan.action.to
      );
    }

    expect(screen.getByText('Popular')).toBeInTheDocument();
    expect(screen.getByText(PAYMENT_NOTE)).toBeInTheDocument();
    expect(document.querySelector('img[src="/effect.png"]')).toBeInTheDocument();
  });
});
