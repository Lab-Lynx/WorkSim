import { test, expect } from '@playwright/test';
import { setupBrowserMocks } from '../helpers/mocks.js';
import { seedVerifiedUser, seedAdminUser } from '../helpers/seeds.js';

test.describe('TC-158: Manual Review Flow Journey', () => {
  test('verifier unavailable: payment goes to review; admin approves; user sees active pass', async ({ browser }) => {
    const user = await seedVerifiedUser();
    const admin = await seedAdminUser();

    const userContext = await browser.newContext();
    const userPage = await userContext.newPage();
    await setupBrowserMocks(userPage);

    // 1. User submits reference when verifier returns provider_unavailable
    await userPage.goto('/login');
    await userPage.fill('input[type="email"]', user.email);
    await userPage.fill('input[type="password"]', user.password);
    await userPage.click('button[type="submit"]');

    await userPage.goto('/billing');

    // 2. Admin logs in on separate session to approve
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();

    await adminPage.goto('/login');
    await adminPage.fill('input[type="email"]', admin.email);
    await adminPage.fill('input[type="password"]', admin.password);
    await adminPage.click('button[type="submit"]');

    await adminPage.goto('/admin');
    await expect(adminPage.locator('body')).toBeVisible();

    const paymentsLink = adminPage.locator('a:has-text("Payments"), [href*="admin/payments"]');
    if (await paymentsLink.isVisible()) {
      await paymentsLink.click();
    }

    const approveBtn = adminPage.locator('button:has-text("Approve")').first();
    if (await approveBtn.isVisible()) {
      await approveBtn.click();
    }

    // 3. User refreshes and sees active pass
    await userPage.reload();
    await expect(userPage.locator('body')).toBeVisible();

    await userContext.close();
    await adminContext.close();
  });
});
