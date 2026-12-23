import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PRIVACY, REFUNDS, TERMS } from '@/content/legal';
import { PrivacyPage, RefundsPage, TermsPage } from '@/pages/legal/LegalPages';

describe('legal pages', () => {
  it.each([
    ['Terms', TermsPage, TERMS],
    ['Privacy', PrivacyPage, PRIVACY],
    ['Refunds', RefundsPage, REFUNDS],
  ])('%s shows the version, every section, and that no lawyer checked it', (_, Page, content) => {
    render(<Page />, { wrapper: MemoryRouter });
    expect(screen.getByRole('heading', { level: 1, name: content.title })).toBeInTheDocument();
    expect(screen.getByText('Version of 1 Nov 2026')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(content.sections.length);
    expect(screen.getByRole('note')).toHaveTextContent(/lawyer has not checked/i);
  });
});
