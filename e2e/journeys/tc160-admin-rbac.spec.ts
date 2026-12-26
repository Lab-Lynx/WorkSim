import { test, expect } from '@playwright/test';
import { seedAdminUser, seedVerifiedUser } from '../helpers/seeds.js';
import { API_URL, logIn, newWindow } from '../helpers/session.js';

test.describe('TC-160: Only admins see the admin pages', () => {
  test('a user gets 403 from the page and from the API', async ({ browser }) => {
    const page = await newWindow(browser);
    await logIn(page, await seedVerifiedUser());

    const denied = await page.request.get(`${API_URL}/admin/overview`);
    expect(denied.status()).toBe(403);
    expect((await denied.json()).code).toBe('ADMIN_ONLY');

    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Only admins can see this page' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Admin', exact: true })).toHaveCount(0);
  });

  test('an admin sees the numbers', async ({ browser }) => {
    const page = await newWindow(browser);
    await logIn(page, await seedAdminUser());
    await page.goto('/dashboard');
    await page.getByRole('link', { name: 'Admin', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Funnel' })).toContainText('Registered');
    await expect(page.getByText('This metric could not be loaded')).toHaveCount(0);
  });
});
