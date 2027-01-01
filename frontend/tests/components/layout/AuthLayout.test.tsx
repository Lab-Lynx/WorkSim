import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthLayout } from '@/components/layout/AuthLayout';

// Mock useFocusPageHeading hook
const mockUseFocusPageHeading = vi.fn();
vi.mock('../../../src/hooks/useFocusPageHeading', () => ({
  useFocusPageHeading: () => mockUseFocusPageHeading(),
}));

const renderLayout = (children: ReactNode) =>
  render(<AuthLayout>{children}</AuthLayout>, { wrapper: MemoryRouter });

describe('AuthLayout', () => {
  it('renders its child content inside the centered layout card', () => {
    renderLayout(<div data-testid="test-child">Auth Form Content</div>);

    const child = screen.getByTestId('test-child');
    expect(child).toBeInTheDocument();
    expect(child).toHaveTextContent('Auth Form Content');
  });

  it('calls useFocusPageHeading on render', () => {
    renderLayout(<h1>Log in</h1>);

    expect(mockUseFocusPageHeading).toHaveBeenCalled();
  });

  it('uses the local brand logo and contains no third-party assets or external links', () => {
    const { container } = renderLayout(<h1>Register</h1>);

    expect(container.querySelectorAll('script')).toHaveLength(0);
    expect(container.querySelector('img')).toHaveAttribute('src', '/logo.png');
    expect(screen.getByAltText('WorkSim')).toBeInTheDocument();
    expect(container.querySelectorAll("img[src^='http']")).toHaveLength(0);
    expect(container.querySelectorAll("a[href^='http']")).toHaveLength(0);
  });

  it('leads back to the home page, on a phone too', () => {
    renderLayout(<h1>Log in</h1>);

    const links = screen.getAllByRole('link', { name: 'Back to home' });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute('href', '/');
  });

  it('renders the right-panel background image and footer tagline', () => {
    const { container } = renderLayout(<h1>Log in</h1>);

    expect(container.querySelector("img[src='/auth-bg.png']")).toBeInTheDocument();
    expect(screen.getByText('Real tickets. Real practice.')).toBeInTheDocument();
  });
});
