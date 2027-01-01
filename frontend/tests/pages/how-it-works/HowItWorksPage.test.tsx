import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PRACTICE_INTENT } from '@/content/how-it-works';
import HowItWorksPage from '@/pages/how-it-works/HowItWorksPage';

describe('HowItWorksPage', () => {
  it('renders the hero, all seven workflow steps, focus areas, FAQ, and CTA', () => {
    render(<HowItWorksPage />, { wrapper: MemoryRouter });

    const main = within(screen.getByRole('main'));
    expect(
      main.getByRole('heading', { level: 1, name: /learn the workflow behind the code\./i })
    ).toBeInTheDocument();
    expect(main.getByRole('link', { name: 'Get Started' })).toHaveAttribute('href', '/register');

    expect(main.getAllByText(/^Step \d:/)).toHaveLength(7);
    expect(
      main.getByRole('heading', { name: PRACTICE_INTENT.title })
    ).toBeInTheDocument();
    expect(main.getByRole('heading', { name: 'Common questions' })).toBeInTheDocument();
    expect(main.getByRole('heading', { name: 'Built around practice' })).toBeInTheDocument();
  });
});
