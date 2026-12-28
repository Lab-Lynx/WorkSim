import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FeatureRows from '@/features/landing/components/FeatureRows';

function mockMatchMedia({ desktop, reducedMotion }: { desktop: boolean; reducedMotion: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn((query: string) => ({
      matches:
        (query.includes('min-width: 1024px') && desktop) ||
        (query.includes('prefers-reduced-motion: reduce') && reducedMotion),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('FeatureRows', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the sticky scroll showcase on desktop when motion is allowed', () => {
    mockMatchMedia({ desktop: true, reducedMotion: false });
    const { container } = render(<FeatureRows />);

    const track = container.querySelector('[style*="height: 500svh"]');
    expect(track).toBeInTheDocument();
    expect(container.querySelector('.sticky')).toBeInTheDocument();
    expect(document.getElementById('credentials')).toBeInTheDocument();

    for (const heading of [
      'Automated Evaluation',
      'AI Mentor Guidance',
      'GitHub Workflow',
      'Real-World Tickets',
      'Certificate',
    ]) {
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    }
  });

  it('renders the stacked layout on mobile viewports', () => {
    mockMatchMedia({ desktop: false, reducedMotion: false });
    const { container } = render(<FeatureRows />);

    expect(container.querySelector('[style*="height: 500svh"]')).not.toBeInTheDocument();
    expect(container.querySelector('.sticky')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Automated Evaluation' })).toBeInTheDocument();
  });

  it('respects prefers-reduced-motion by rendering the static stacked layout', () => {
    mockMatchMedia({ desktop: true, reducedMotion: true });
    const { container } = render(<FeatureRows />);

    expect(container.querySelector('[style*="height: 500svh"]')).not.toBeInTheDocument();
    expect(container.querySelector('.sticky')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Certificate' })).toBeInTheDocument();
  });
});
