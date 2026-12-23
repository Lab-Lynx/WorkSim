import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SUPPORT_EMAIL } from '@/config/app.config';
import ContactPage from '@/pages/public/ContactPage';
import { renderAdmin } from '../../helpers/admin';

describe('ContactPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the form, the email address and the hours', () => {
    renderAdmin(<ContactPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/talk about your practice/i);
    expect(screen.getByRole('button', { name: 'Send message' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: SUPPORT_EMAIL })).toHaveAttribute(
      'href',
      `mailto:${SUPPORT_EMAIL}`
    );
    expect(screen.getByText(/9:00–17:00 EAT/)).toBeInTheDocument();
  });

  it('has no live chat, because we do not have one', () => {
    renderAdmin(<ContactPage />);
    expect(screen.queryByText(/live chat/i)).not.toBeInTheDocument();
  });
});
