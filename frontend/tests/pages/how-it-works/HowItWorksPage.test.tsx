import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { EXPLAINERS, EXPLAINER_TOPICS } from '@/content/explainers';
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

  it('renders all eight explainers (EX-01..EX-08) with anchor targets (TC-151)', () => {
    const { container } = render(<HowItWorksPage />, { wrapper: MemoryRouter });

    const main = within(screen.getByRole('main'));
    for (const topic of EXPLAINER_TOPICS) {
      expect(main.getByRole('heading', { name: EXPLAINERS[topic].term })).toBeInTheDocument();
      // The flow boxes and the ticket-page popovers link here by id, so each must exist.
      expect(container.querySelector(`#${topic}`)).not.toBeNull();
    }
    expect(EXPLAINER_TOPICS).toHaveLength(8);
  });
});
