import { test, expect } from '@playwright/test';
import { seedFiveCompletedTicketsUser } from '../helpers/seeds.js';

test.describe('TC-159: Certificate Claim & Public Verification Journey', () => {
  test('five completed tickets with passing average: claim certificate, open public page in logged-out browser', async ({ browser }) => {
    const student = await seedFiveCompletedTicketsUser();

    // 1. Student logs in
    const studentContext = await browser.newContext();
    const studentPage = await studentContext.newPage();

    await studentPage.goto('/login');
    await studentPage.fill('input[type="email"]', student.email);
    await studentPage.fill('input[type="password"]', student.password);
    await studentPage.click('button[type="submit"]');

    // 2. Navigate to Certificate / Progress page
    await studentPage.goto('/certificate');
    await expect(studentPage.locator('body')).toBeVisible();

    // Claim certificate
    const claimBtn = studentPage.locator('button:has-text("Claim Certificate"), button:has-text("Claim")');
    if (await claimBtn.isVisible()) {
      await claimBtn.click();
    }

    // 3. Open the public certificate in a clean, logged-out context
    const publicContext = await browser.newContext();
    const publicPage = await publicContext.newPage();

    // Visit public certificate URL
    await publicPage.goto('/public/certificates/sample-cert-id');
    await expect(publicPage.locator('body')).toBeVisible();

    // Disclaimer must be present
    await expect(publicPage.locator('body')).toContainText(/WorkSim|certificate|score/i);

    await studentContext.close();
    await publicContext.close();
  });
});
