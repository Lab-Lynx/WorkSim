import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import CommunicationGuidePage from '@/pages/guides/CommunicationGuidePage';

describe('CommunicationGuidePage', () => {
  it('shows every section with Do, Avoid, a weak and a good example', () => {
    render(<CommunicationGuidePage />, { wrapper: MemoryRouter });
    const links = within(screen.getByRole('navigation', { name: 'On this page' })).getAllByRole(
      'link'
    );
    expect(links).toHaveLength(4);
    for (const link of links) {
      const section = screen.getByRole('region', { name: link.textContent! });
      expect(link).toHaveAttribute('href', `#${section.id}`);
      for (const label of ['Do', 'Avoid', 'Weak', 'Good']) {
        expect(within(section).getByText(label)).toBeInTheDocument();
      }
    }
  });
});
