import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ROUTES } from '@/constants';
import { CTA } from '@/content/landing';
import CtaSection from '@/features/landing/components/CtaSection';

describe('CtaSection', () => {
  it('renders the CTA copy, actions, and /effect3.png background', () => {
    render(<CtaSection />, { wrapper: MemoryRouter });

    expect(screen.getByRole('heading', { name: CTA.title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /get started free/i })).toHaveAttribute(
      'href',
      ROUTES.REGISTER
    );
    expect(screen.getByRole('link', { name: /explore how it works/i })).toHaveAttribute(
      'href',
      ROUTES.HOW_IT_WORKS
    );
    expect(document.querySelector('img[src="/effect3.png"]')).toBeInTheDocument();
  });
});
