import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import PublicPage from '@/components/layout/PublicPage';

describe('PublicPage', () => {
  it('has a header, the content and a footer, and starts at the top after a link', () => {
    render(
      <MemoryRouter>
        <PublicPage>
          <Link to="/next">Next</Link>
        </PublicPage>
      </MemoryRouter>
    );
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    document.documentElement.scrollTop = 900;
    fireEvent.click(screen.getByRole('link', { name: 'Next' }));
    expect(document.documentElement.scrollTop).toBe(0);
  });
});
