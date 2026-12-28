import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ROUTES } from '@/constants';
import LandingPage from '@/pages/public/LandingPage';

const show = () =>
  render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>
  );

describe('LandingPage', () => {
  it('has one main headline, and every "Get started" goes to register', () => {
    show();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Your first job, before you get your first job.'
    );
    const links = screen.getAllByRole('link', { name: /get started/i });
    expect(links.length).toBeGreaterThan(3);
    for (const link of links) expect(link).toHaveAttribute('href', ROUTES.REGISTER);
  });

  it.each(['how-it-works', 'features', 'pricing', 'testimonials', 'faq'])(
    'has the part #%s with a heading',
    (id) => {
      show();
      const part = document.getElementById(id);
      expect(part).toHaveAccessibleName();
      expect(within(part!).getAllByRole('heading', { level: 2 })).toHaveLength(1);
    }
  );

  it('has the certificate part that the sign-in pages link to', () => {
    show();
    const part = document.getElementById('credentials')!;
    expect(within(part).getByRole('heading', { name: 'Certificate' })).toBeInTheDocument();
  });

  it('shows invented numbers and quotes only as examples', () => {
    show();
    expect(screen.getByText('Example score')).toBeInTheDocument();
    expect(screen.getByText(/example quotes/i)).toBeInTheDocument();
    expect(screen.queryByText(/unlimited|annually/i)).not.toBeInTheDocument();
  });

  it('shows the six steps, a real ticket and the three tracks', () => {
    show();
    expect(screen.getByText('[ 06 ]')).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Example ticket' })).toHaveTextContent(
      'Add pagination to the activity feed'
    );
    for (const name of [
      'Automated Evaluation',
      'AI Mentor Guidance',
      'GitHub Workflow',
      'Real-World Tickets',
      'Certificate',
      'React',
      'Node.js',
      'Django',
    ])
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
  });
});
