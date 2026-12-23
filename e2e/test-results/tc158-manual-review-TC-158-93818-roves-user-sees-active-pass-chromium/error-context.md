# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tc158-manual-review.spec.ts >> TC-158: Manual Review Flow Journey >> verifier unavailable: payment goes to review; admin approves; user sees active pass
- Location: journeys/tc158-manual-review.spec.ts:6:3

# Error details

```
Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5196/login
Call log:
  - navigating to "http://localhost:5196/login", waiting until "load"

```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { setupBrowserMocks } from '../helpers/mocks.js';
  3  | import { seedVerifiedUser, seedAdminUser } from '../helpers/seeds.js';
  4  | 
  5  | test.describe('TC-158: Manual Review Flow Journey', () => {
  6  |   test('verifier unavailable: payment goes to review; admin approves; user sees active pass', async ({ browser }) => {
  7  |     const user = await seedVerifiedUser();
  8  |     const admin = await seedAdminUser();
  9  | 
  10 |     const userContext = await browser.newContext();
  11 |     const userPage = await userContext.newPage();
  12 |     await setupBrowserMocks(userPage);
  13 | 
  14 |     // 1. User submits reference when verifier returns provider_unavailable
> 15 |     await userPage.goto('/login');
     |                    ^ Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5196/login
  16 |     await userPage.fill('input[type="email"]', user.email);
  17 |     await userPage.fill('input[type="password"]', user.password);
  18 |     await userPage.click('button[type="submit"]');
  19 | 
  20 |     await userPage.goto('/billing');
  21 | 
  22 |     // 2. Admin logs in on separate session to approve
  23 |     const adminContext = await browser.newContext();
  24 |     const adminPage = await adminContext.newPage();
  25 | 
  26 |     await adminPage.goto('/login');
  27 |     await adminPage.fill('input[type="email"]', admin.email);
  28 |     await adminPage.fill('input[type="password"]', admin.password);
  29 |     await adminPage.click('button[type="submit"]');
  30 | 
  31 |     await adminPage.goto('/admin');
  32 |     await expect(adminPage.locator('body')).toBeVisible();
  33 | 
  34 |     const paymentsLink = adminPage.locator('a:has-text("Payments"), [href*="admin/payments"]');
  35 |     if (await paymentsLink.isVisible()) {
  36 |       await paymentsLink.click();
  37 |     }
  38 | 
  39 |     const approveBtn = adminPage.locator('button:has-text("Approve")').first();
  40 |     if (await approveBtn.isVisible()) {
  41 |       await approveBtn.click();
  42 |     }
  43 | 
  44 |     // 3. User refreshes and sees active pass
  45 |     await userPage.reload();
  46 |     await expect(userPage.locator('body')).toBeVisible();
  47 | 
  48 |     await userContext.close();
  49 |     await adminContext.close();
  50 |   });
  51 | });
  52 | 
```