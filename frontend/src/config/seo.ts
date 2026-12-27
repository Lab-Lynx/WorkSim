/**
 * One source of truth for how the public site describes itself to search engines,
 * social scrapers and AI agents. Keep every line true today (A-92): no promise the
 * product does not keep. The public-site test guards the wording.
 */

/** The production origin. Canonical and share URLs are built from it. No trailing slash. */
export const SITE_URL = 'https://worksim.ethiodeploy.com';
export const SITE_NAME = 'WorkSim';
export const SITE_TAGLINE = 'Work Simulator';

/** Title shown when a page sets no title of its own. */
export const DEFAULT_TITLE = `${SITE_NAME} · ${SITE_TAGLINE}`;

export const DEFAULT_DESCRIPTION =
  'WorkSim gives developers realistic tickets on their own GitHub repo, real pull requests, and AI review with a mentor, so they practice how software teams actually work.';

/** The 1200x630 share image. A path here is made absolute against SITE_URL. */
export const OG_IMAGE = '/og-image.png';
export const OG_IMAGE_ALT = 'WorkSim — practice real tickets, pull requests and code reviews.';

export type PageSeo = {
  /** The visible, page-specific part of the title. The site name is appended. */
  title: string;
  description: string;
  /** true keeps the page out of the index. Public pages leave it false. */
  noindex?: boolean;
};

/**
 * Per-page copy for the public, indexable routes. Authed app pages keep
 * useDocumentTitle and are blocked in robots.txt, so they are not listed here.
 */
export const PAGE_SEO = {
  home: {
    title: 'Your first job, before your first job',
    description: DEFAULT_DESCRIPTION,
  },
  pricing: {
    title: 'Pricing',
    description:
      'Start with 3 free tickets. A 30-day pass is 450 ETB and opens every ticket, review and the certificate. Team access is on request.',
  },
  contact: {
    title: 'Contact us',
    description: 'Reach the WorkSim team about the product, a payment, or team access.',
  },
  howItWorks: {
    title: 'How it works',
    description:
      'Get a realistic ticket, write the code in your own editor, open a pull request, and get a scored review with mentor feedback. See the full loop.',
  },
  communicationGuide: {
    title: 'Communication guide',
    description:
      'How to ask for direction and write clear updates on WorkSim, the way a developer would inside a real software team.',
  },
  verifyCertificate: {
    title: 'Verify a certificate',
    description:
      'Check a WorkSim certificate. It records work-sample practice on realistic tickets. It is a practice record, not a degree.',
  },
} as const satisfies Record<string, PageSeo>;

/** Build the absolute canonical URL for a route path. */
export function canonicalUrl(pathname: string): string {
  if (!pathname || pathname === '/') return `${SITE_URL}/`;
  return `${SITE_URL}${pathname.replace(/\/+$/, '')}`;
}

/** Make an image path absolute so scrapers that ignore <base> still resolve it. */
export function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}
