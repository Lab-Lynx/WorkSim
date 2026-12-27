import { describe, expect, it } from 'vitest';
import robots from '../../public/robots.txt?raw';
import sitemap from '../../public/sitemap.xml?raw';
import llms from '../../public/llms.txt?raw';
import manifestRaw from '../../public/site.webmanifest?raw';
import html from '../../index.html?raw';

const SITE = 'https://worksim.ethiodeploy.com';
// The public, indexable pages. Every one must appear in both the sitemap and llms.txt.
const PUBLIC_PATHS = [
  '/',
  '/how-it-works',
  '/pricing',
  '/contact',
  '/guides/communication',
  '/legal/terms',
  '/legal/privacy',
  '/legal/refunds',
];
const urlFor = (path: string) => (path === '/' ? `${SITE}/` : `${SITE}${path}`);

describe('robots.txt', () => {
  it('points crawlers at the sitemap', () => {
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });
  it('blocks the signed-in app', () => {
    for (const path of ['/dashboard', '/billing', '/admin', '/tickets', '/settings']) {
      expect(robots).toContain(`Disallow: ${path}`);
    }
  });
});

describe('sitemap.xml', () => {
  it('lists every public page as an absolute URL', () => {
    for (const path of PUBLIC_PATHS) {
      expect(sitemap).toContain(`<loc>${urlFor(path)}</loc>`);
    }
  });
  it('does not expose a signed-in route', () => {
    expect(sitemap).not.toMatch(/\/(dashboard|billing|admin|settings|tickets)\b/);
  });
});

describe('llms.txt', () => {
  it('starts with the site name as an H1 and a summary blockquote', () => {
    expect(llms.startsWith('# WorkSim')).toBe(true);
    expect(llms).toMatch(/^> /m);
  });
  it('links every public page', () => {
    for (const path of PUBLIC_PATHS) {
      expect(llms).toContain(urlFor(path));
    }
  });
});

describe('site.webmanifest', () => {
  it('is valid JSON with the essentials', () => {
    const manifest = JSON.parse(manifestRaw);
    expect(manifest.name).toContain('WorkSim');
    expect(manifest.start_url).toBe('/');
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.length).toBeGreaterThan(0);
  });
});

describe('index.html', () => {
  it('has a canonical, an absolute 1200x630 share image, and a large Twitter card', () => {
    expect(html).toContain(`<link rel="canonical" href="${SITE}/" />`);
    expect(html).toContain(`content="${SITE}/og-image.png"`);
    expect(html).toContain('content="1200"');
    expect(html).toContain('content="630"');
    expect(html).toContain('content="summary_large_image"');
    expect(html).toContain('href="/site.webmanifest"');
  });

  it('carries valid JSON-LD for Organization, WebSite and SoftwareApplication', () => {
    const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    expect(match).not.toBeNull();
    const data = JSON.parse(match![1]);
    const types = data['@graph'].map((node: { '@type': string }) => node['@type']);
    expect(types).toEqual(expect.arrayContaining(['Organization', 'WebSite', 'SoftwareApplication']));
  });
});
