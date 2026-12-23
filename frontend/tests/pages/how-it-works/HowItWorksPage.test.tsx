import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import HowItWorksPage from '@/pages/how-it-works/HowItWorksPage';

describe('HowItWorksPage', () => {
  it('has a target for every box, all steps, and all eight words', () => {
    const { container } = render(<HowItWorksPage />, { wrapper: MemoryRouter });
    const flow = screen.getByRole('list', { name: 'The way of a change' });
    for (const link of within(flow).getAllByRole('link')) {
      expect(container.querySelector(link.getAttribute('href')!)).toBeInTheDocument();
    }
    expect(screen.getAllByText(/^Step \d:/)).toHaveLength(7);
    expect(screen.getAllByText('On WorkSim')).toHaveLength(8);
    // One is in the header and one is on the page.
    for (const link of screen.getAllByRole('link', { name: 'Get started' })) {
      expect(link).toHaveAttribute('href', '/register');
    }
  });
});
