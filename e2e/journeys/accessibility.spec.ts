import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import {
  seedAdminUser,
  seedUserWithEverything,
  seedUserWithoutFreeTickets,
  seedUserWithoutTerms,
  type SeededUser,
} from '../helpers/seeds.js';
import { API_URL, logIn, newWindow } from '../helpers/session.js';

/** Who opens the page decides what is on it. */
const pages: { who: string; seed: (() => Promise<SeededUser>) | null; paths: string[] }[] = [
  {
    who: 'a visitor',
    seed: null,
    paths: [
      '/',
      '/pricing',
      '/how-it-works',
      '/contact',
      '/legal/terms',
      '/legal/privacy',
      '/legal/refunds',
      '/guides/communication',
      '/login',
      '/register',
      '/forgot-password',
      '/reset-password',
      '/verify-email',
      '/verify/unknown',
    ],
  },
  {
    who: 'a user with a ticket and a certificate',
    seed: seedUserWithEverything,
    paths: ['/dashboard', '/tickets', '/submissions', '/profile', '/certificate', '/github', '/billing', '/settings'],
  },
  { who: 'a user who must pay', seed: seedUserWithoutFreeTickets, paths: ['/dashboard', '/billing'] },
  { who: 'a user without the Terms', seed: seedUserWithoutTerms, paths: ['/dashboard'] },
  {
    who: 'an admin',
    seed: seedAdminUser,
    paths: ['/admin', '/admin/payments', '/admin/users', '/admin/audit', '/admin/feedback'],
  },
];

/** "serious" and "critical" are the levels that block a user (Doc 17 §17.12). */
async function findProblems(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  return violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .flatMap(({ id, nodes }) => nodes.map((node) => `${id}: ${node.html.slice(0, 160)}`));
}

/** How far the page can move to the side. The app scrolls in a frame around `main`. */
function measureExtraWidth(): number {
  const frames = [...document.querySelectorAll('html, main, :has(main)')];
  return Math.max(...frames.map((frame) => frame.scrollWidth - frame.clientWidth));
}

/** Text or a control outside the screen, where the user cannot scroll to it. Runs in the browser. */
function findCutText(): string[] {
  const canScroll = (element: Element): boolean => {
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      // The app scrolls inside its frame, up and down only. A table can scroll to the side.
      if (parent.matches('main, :has(main)')) return false;
      if (['auto', 'scroll'].includes(getComputedStyle(parent).overflowX)) return true;
    }
    return false;
  };
  return [...document.querySelectorAll('h1, h2, h3, p, li, label, a, button, input, textarea')]
    .filter((element) => {
      const { width, left, right } = element.getBoundingClientRect();
      const isOutside = width > 1 && (right > window.innerWidth + 1 || left < -1);
      return isOutside && !element.closest('[aria-hidden="true"]') && !canScroll(element);
    })
    .map((element) => `cut at 320 px: ${element.outerHTML.slice(0, 160)}`);
}

for (const theme of ['light', 'dark']) {
  for (const { who, seed, paths } of pages) {
    test(`${who}, ${theme}: no serious problems, and nothing is wider than 320 px`, async ({
      browser,
    }) => {
      test.setTimeout(120_000); // Many pages in one test.
      const page = await newWindow(browser);
      const opened = [...paths];
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript((value) => localStorage.setItem('worksim-theme', value), theme);
      if (seed) await logIn(page, await seed());
      if (seed === seedUserWithEverything) {
        const claimed = await page.request.post(`${API_URL}/certificates`, {
          data: { displayName: 'Abeba Tesfaye' },
        });
        expect(claimed.status()).toBe(201);
        const { publicId } = (await claimed.json()).data.certificate;
        opened.push(`/verify/${publicId}`);
        const { data } = await (await page.request.get(`${API_URL}/submissions`)).json();
        opened.push(`/submissions/${data.items[0].ticket.id}`);
      }

      if (seed === seedAdminUser) {
        const { data } = await (await page.request.get(`${API_URL}/admin/users`)).json();
        expect(data.items[0].id).toBeTruthy();
        opened.push(`/admin/users/${data.items[0].id}`);
      }

      const problems: Record<string, string[]> = {};
      for (const path of opened) {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(path, { waitUntil: 'networkidle' });
        // Pages without a theme button are always light.
        const isDark = await page.evaluate(() =>
          Boolean(document.querySelector('.dark, [data-theme="dark"]')),
        );
        if (seed && !path.startsWith('/verify/')) expect(isDark, path).toBe(theme === 'dark');
        await expect(page.getByRole('heading').first(), path).toBeVisible();
        const found = await findProblems(page);

        await page.setViewportSize({ width: 320, height: 700 });
        // A chart needs a moment to get smaller. A page that stays too wide has a problem.
        await expect
          .poll(() => page.evaluate(measureExtraWidth), { timeout: 2000 })
          .toBeLessThanOrEqual(0)
          .catch(() => undefined);
        found.push(...(await page.evaluate(findCutText)));
        const extra = await page.evaluate(measureExtraWidth);
        if (extra > 0) found.push(`${extra} px too wide at 320 px`);
        if (found.length > 0) problems[path] = found;
      }
      expect(problems).toEqual({});
    });
  }
}
