import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  DEFAULT_DESCRIPTION,
  OG_IMAGE,
  OG_IMAGE_ALT,
  SITE_NAME,
  SITE_TAGLINE,
  absoluteUrl,
  canonicalUrl,
} from '@/config/seo';

type SeoInput = {
  /** The visible, page-specific part of the title. The site name is appended. */
  title: string;
  description?: string;
  /** true keeps the page out of the index. */
  noindex?: boolean;
  /** Share image path or URL. Defaults to the site share image. */
  image?: string;
};

/**
 * useSeo — sets the document head for one route: title, description, canonical,
 * Open Graph and Twitter tags. It upserts, so a tag missing from index.html is
 * created and an existing one is updated. This runs in the browser, so JS-rendering
 * crawlers (Googlebot) and real users get correct per-page metadata. Social and AI
 * scrapers that do not run JS still read the static tags in index.html.
 */
export function useSeo(page: SeoInput): void {
  const { pathname } = useLocation();
  const { title, description = DEFAULT_DESCRIPTION, noindex = false, image = OG_IMAGE } = page;

  useEffect(() => {
    const fullTitle = title.trim() ? `${title.trim()} · ${SITE_TAGLINE}` : `${SITE_NAME} · ${SITE_TAGLINE}`;
    const canonical = canonicalUrl(pathname);
    const imageUrl = absoluteUrl(image);

    document.title = fullTitle;
    setLink('canonical', canonical);
    setMeta('name', 'description', description);
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');

    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:url', canonical);
    setMeta('property', 'og:image', imageUrl);
    setMeta('property', 'og:image:alt', OG_IMAGE_ALT);

    setMeta('name', 'twitter:title', fullTitle);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', imageUrl);
  }, [title, description, noindex, image, pathname]);
}

function setMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLink(rel: string, href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export default useSeo;
