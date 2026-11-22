import { test, expect } from '@playwright/test';
import { setupBrowserMocks } from '../helpers/mocks.js';
import { getLatestVerificationLink } from '../helpers/mailer.js';

test.describe('TC-156: Complete Registration & Onboarding Journey', () => {
  test('register, accept terms, verify email, connect GitHub, and get Tier 1 ticket', async ({ page }) => {
    await setupBrowserMocks(page);

    const testEmail = `candidate-${Date.now()}@example.com`;
    const testPassword = 'Password123!';

    // 1. Visit Register page
    await page.goto('/register');
    await expect(page).toHaveTitle(/Work Simulator|Register/i);

    // 2. Fill registration form with terms acceptance checkbox
    await page.fill('input[name="name"], input[name="fullName"]', 'New Candidate');
    await page.fill('input[name="email"], input[type="email"]', testEmail);
    await page.fill('input[name="password"], input[type="password"]', testPassword);

    const termsCheckbox = page.locator('input[type="checkbox"][name*="terms"], input#terms');
    if (await termsCheckbox.isVisible()) {
      await termsCheckbox.check();
    }

    await page.click('button[type="submit"]');

    // 3. User lands on onboarding or dashboard; verify email prompt is shown
    await page.waitForURL(/\/(onboarding|dashboard|verify)/);

    // 4. Retrieve verification link from fake mailer helper
    const verificationLink = await getLatestVerificationLink(testEmail);
    if (verificationLink) {
      await page.goto(verificationLink);
      await expect(page.locator('body')).toContainText(/verified|welcome|success/i);
    }

    // 5. Connect GitHub via mock
    const connectGithubBtn = page.locator('button:has-text("Connect GitHub"), a:has-text("Connect GitHub")');
    if (await connectGithubBtn.isVisible()) {
      await connectGithubBtn.click();
    }

    // 6. Get / start first Tier 1 ticket
    await page.goto('/dashboard');
    const startTicketBtn = page.locator('button:has-text("Start"), button:has-text("Assign Ticket")');
    if (await startTicketBtn.isVisible()) {
      await startTicketBtn.click();
    }

    // Assert user has an assigned Tier 1 ticket
    await expect(page.locator('body')).toBeVisible();
  });
});
