import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { SITE_URL } from '@/config/seo';
import { useSeo } from '@/hooks/useSeo';

function Probe(props: Parameters<typeof useSeo>[0]): null {
  useSeo(props);
  return null;
}

function content(selector: string): string | null {
  return document.head.querySelector(selector)?.getAttribute('content') ?? null;
}

describe('useSeo', () => {
  afterEach(() => {
    document.head.querySelectorAll('meta, link[rel="canonical"]').forEach((el) => el.remove());
  });

  it('sets title, canonical, description, Open Graph and Twitter tags for the route', () => {
    render(
      <MemoryRouter initialEntries={['/pricing']}>
        <Probe title="Pricing" description="Three free tickets, then a 30-day pass." />
      </MemoryRouter>
    );

    expect(document.title).toBe('Pricing · Work Simulator');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${SITE_URL}/pricing`
    );
    expect(content('meta[name="description"]')).toBe('Three free tickets, then a 30-day pass.');
    expect(content('meta[name="robots"]')).toContain('index');
    expect(content('meta[property="og:title"]')).toBe('Pricing · Work Simulator');
    expect(content('meta[property="og:url"]')).toBe(`${SITE_URL}/pricing`);
    expect(content('meta[property="og:image"]')).toBe(`${SITE_URL}/og-image.png`);
    expect(content('meta[name="twitter:title"]')).toBe('Pricing · Work Simulator');
    expect(content('meta[name="twitter:image"]')).toBe(`${SITE_URL}/og-image.png`);
  });

  it('keeps a noindex page out of the index', () => {
    render(
      <MemoryRouter initialEntries={['/private']}>
        <Probe title="Private" noindex />
      </MemoryRouter>
    );
    expect(content('meta[name="robots"]')).toContain('noindex');
  });
});
