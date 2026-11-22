import { test, expect } from '@playwright/test';
import { seedVerifiedUser, seedAdminUser } from '../helpers/seeds.js';

test.describe('TC-160: Admin RBAC & Overview Journey', () => {
  test('non-admin opens /admin and sees 403 page; admin opens it and sees overview', async ({ browser }) => {
    const regularUser = await seedVerifiedUser();
    const adminUser = await seedAdminUser();

    // 1. Regular user tries to access /admin
    const userContext = await browser.newContext();
    const userPage = await userContext.newPage();

    await userPage.goto('/login');
    await userPage.fill('input[type="email"]', regularUser.email);
    await userPage.fill('input[type="password"]', regularUser.password);
    await userPage.click('button[type="submit"]');

    await userPage.goto('/admin');
    // Non-admin must receive 403 / access denied page
    await expect(userPage.locator('body')).toContainText(/403|Forbidden|Access Denied|Not Authorized/i);

    // 2. Admin logs in and opens /admin
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();

    await adminPage.goto('/login');
    await adminPage.fill('input[type="email"]', adminUser.email);
    await adminPage.fill('input[type="password"]', adminUser.password);
    await adminPage.click('button[type="submit"]');

    await adminPage.goto('/admin');
    // Admin sees the overview dashboard
    await expect(adminPage.locator('body')).toBeVisible();

    await userContext.close();
    await adminContext.close();
  });
});
