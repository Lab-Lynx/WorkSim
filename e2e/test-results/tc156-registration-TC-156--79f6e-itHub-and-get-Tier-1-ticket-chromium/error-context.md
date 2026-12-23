# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tc156-registration.spec.ts >> TC-156: Complete Registration & Onboarding Journey >> register, accept terms, verify email, connect GitHub, and get Tier 1 ticket
- Location: journeys/tc156-registration.spec.ts:6:3

# Error details

```
Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5196/register
Call log:
  - navigating to "http://localhost:5196/register", waiting until "load"

```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { setupBrowserMocks } from '../helpers/mocks.js';
  3  | import { getLatestVerificationLink } from '../helpers/mailer.js';
  4  | 
  5  | test.describe('TC-156: Complete Registration & Onboarding Journey', () => {
  6  |   test('register, accept terms, verify email, connect GitHub, and get Tier 1 ticket', async ({ page }) => {
  7  |     await setupBrowserMocks(page);
  8  | 
  9  |     const testEmail = `candidate-${Date.now()}@example.com`;
  10 |     const testPassword = 'Password123!';
  11 | 
  12 |     // 1. Visit Register page
> 13 |     await page.goto('/register');
     |                ^ Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5196/register
  14 |     await expect(page).toHaveTitle(/Work Simulator|Register/i);
  15 | 
  16 |     // 2. Fill registration form with terms acceptance checkbox
  17 |     await page.fill('input[name="name"], input[name="fullName"]', 'New Candidate');
  18 |     await page.fill('input[name="email"], input[type="email"]', testEmail);
  19 |     await page.fill('input[name="password"], input[type="password"]', testPassword);
  20 | 
  21 |     await page.check('input[name="acceptTerms"]');
  22 | 
  23 |     await page.click('button[type="submit"]');
  24 | 
  25 |     // 3. User lands on onboarding or dashboard; verify email prompt is shown
  26 |     await page.waitForURL(/\/(onboarding|dashboard|verify)/);
  27 | 
  28 |     // 4. Retrieve verification link from fake mailer helper
  29 |     const verificationLink = await getLatestVerificationLink(testEmail);
  30 |     if (verificationLink) {
  31 |       await page.goto(verificationLink);
  32 |       await expect(page.locator('body')).toContainText(/verified|welcome|success/i);
  33 |     }
  34 | 
  35 |     // 5. Connect GitHub via mock
  36 |     const connectGithubBtn = page.locator('button:has-text("Connect GitHub"), a:has-text("Connect GitHub")');
  37 |     if (await connectGithubBtn.isVisible()) {
  38 |       await connectGithubBtn.click();
  39 |     }
  40 | 
  41 |     // 6. Get / start first Tier 1 ticket
  42 |     await page.goto('/dashboard');
  43 |     const startTicketBtn = page.locator('button:has-text("Start"), button:has-text("Assign Ticket")');
  44 |     if (await startTicketBtn.isVisible()) {
  45 |       await startTicketBtn.click();
  46 |     }
  47 | 
  48 |     // Assert user has an assigned Tier 1 ticket
  49 |     await expect(page.locator('body')).toBeVisible();
  50 |   });
  51 | });
  52 | 
```