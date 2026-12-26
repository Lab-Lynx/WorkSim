import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { SUPPORT_EMAIL } from '@/config/app.config';
import { ROUTES } from '@/constants';

describe('PublicFooter', () => {
  it('shows the social icons, the email and the legal links', () => {
    render(<PublicFooter />, { wrapper: MemoryRouter });
    for (const name of ['Discord', 'LinkedIn', 'X'])
      expect(screen.getByRole('link', { name })).toHaveAttribute(
        'href',
        'https://worksim.ethiodeploy.com'
      );
    expect(screen.getByRole('link', { name: 'Email' })).toHaveAttribute(
      'href',
      `mailto:${SUPPORT_EMAIL}`
    );
    const legal = within(screen.getByRole('navigation', { name: 'Legal' }));
    expect(legal.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      ROUTES.TERMS,
      ROUTES.PRIVACY,
      '/legal/refunds',
      '/guides/communication',
    ]);
  });
});
