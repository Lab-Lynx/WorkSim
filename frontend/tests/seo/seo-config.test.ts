import { describe, expect, it } from 'vitest';
import {
  PAGE_SEO,
  SITE_URL,
  absoluteUrl,
  canonicalUrl,
  DEFAULT_DESCRIPTION,
} from '@/config/seo';

describe('seo config', () => {
  it('describes every public page truthfully', () => {
    const entries = Object.values(PAGE_SEO);
    expect(entries.length).toBeGreaterThanOrEqual(6);
    for (const { title, description } of entries) {
      expect(title.trim()).not.toBe('');
      // A meta description that works: present and not a stub.
      expect(description.length).toBeGreaterThan(40);
    }
    // Same promise guard the public-site test uses: say only what is true today.
    const words = JSON.stringify([PAGE_SEO, DEFAULT_DESCRIPTION]);
    expect(words).not.toMatch(/unlimited|guarantee|annual|yearly|lifetime/i);
  });

  it('builds absolute canonical URLs with no double slash or trailing slash', () => {
    expect(canonicalUrl('/')).toBe(`${SITE_URL}/`);
    expect(canonicalUrl('/pricing')).toBe(`${SITE_URL}/pricing`);
    expect(canonicalUrl('/legal/terms/')).toBe(`${SITE_URL}/legal/terms`);
  });

  it('makes image paths absolute and leaves full URLs alone', () => {
    expect(absoluteUrl('/og-image.png')).toBe(`${SITE_URL}/og-image.png`);
    expect(absoluteUrl('https://cdn.example.com/x.png')).toBe('https://cdn.example.com/x.png');
  });
});
