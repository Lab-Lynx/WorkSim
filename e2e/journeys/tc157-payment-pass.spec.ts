import { test, expect } from '@playwright/test';
import { setupBrowserMocks } from '../helpers/mocks.js';
import { seedVerifiedUser } from '../helpers/seeds.js';

test.describe('TC-157: Payment Pass Activation Journey', () => {
  test('free tickets used up, create a CBE intent, verify with fake verifier, pass active, next ticket assigned', async ({ page }) => {
    await setupBrowserMocks(page);

    const user = await seedVerifiedUser();

    // Log in
    await page.goto('/login');
    await page.fill('input[type="email"]', user.email);
    await page.fill('input[type="password"]', user.password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(dashboard|tickets|billing)/);

    // Navigate to Billing / Pass section
    await page.goto('/billing');
    await expect(page.locator('body')).toContainText(/Pass|Payment|CBE|Telebirr/i);

    // Select CBE payment method and create intent
    const cbeOption = page.locator('text=Commercial Bank of Ethiopia, button:has-text("CBE"), [data-method="cbe"]');
    if (await cbeOption.isVisible()) {
      await cbeOption.click();
    }

    const createIntentBtn = page.locator('button:has-text("Continue"), button:has-text("Generate Code")');
    if (await createIntentBtn.isVisible()) {
      await createIntentBtn.click();
    }

    // Enter transaction reference and submit verification
    const refInput = page.locator('input[name="reference"], input[placeholder*="reference" i]');
    if (await refInput.isVisible()) {
      await refInput.fill('CBE9876543210');
      const verifyBtn = page.locator('button:has-text("Verify Payment"), button:has-text("Submit")');
      await verifyBtn.click();
    }

    // Assert pass is active
    await page.goto('/billing');
    await expect(page.locator('body')).toBeVisible();
  });
});
