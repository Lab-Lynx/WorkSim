import { test, expect, type Page } from '@playwright/test';
import { seedVerifiedUser, seedAdminUser, type SeededUser } from '../helpers/seeds.js';

const API_URL = process.env.VITE_API_URL || 'http://localhost:3000/api/v1';

async function login(page: Page, user: SeededUser): Promise<void> {
  await page.goto('/login');
  await page.fill('input[type="email"]', user.email);
  await page.fill('input[type="password"]', user.password);
  await page.click('button[type="submit"]');
  await page.waitForURL((url) => url.pathname !== '/login');
}

test.describe('TC-160: Admin RBAC & Overview Journey', () => {
  test('admin API rejects a logged-in non-admin with 403 and returns the overview to an admin', async ({ browser }) => {
    const userContext = await browser.newContext();
    await login(await userContext.newPage(), await seedVerifiedUser());
    const denied = await userContext.request.get(`${API_URL}/admin/overview`);
    expect(denied.status()).toBe(403);
    expect((await denied.json()).code).toBe('ADMIN_ONLY');

    const adminContext = await browser.newContext();
    await login(await adminContext.newPage(), await seedAdminUser());
    const allowed = await adminContext.request.get(`${API_URL}/admin/overview`);
    expect(allowed.status()).toBe(200);

    await userContext.close();
    await adminContext.close();
  });

  // The frontend has no /admin page yet, so it renders 404 for everyone.
  // Change test.fixme to test once the page exists.
  test.fixme('non-admin opens /admin and sees 403 page; admin opens it and sees overview', async ({ browser }) => {
    const userContext = await browser.newContext();
    const userPage = await userContext.newPage();
    await login(userPage, await seedVerifiedUser());
    await userPage.goto('/admin');
    await expect(userPage.locator('body')).toContainText(/403|Forbidden|Access Denied|Not Authorized/i);

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await login(adminPage, await seedAdminUser());
    await adminPage.goto('/admin');
    await expect(adminPage.locator('body')).toContainText(/overview/i);

    await userContext.close();
    await adminContext.close();
  });
});
