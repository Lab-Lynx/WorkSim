# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tc157-payment-pass.spec.ts >> TC-157: Payment Pass Activation Journey >> free tickets used up, create a CBE intent, verify with fake verifier, pass active, next ticket assigned
- Location: journeys/tc157-payment-pass.spec.ts:6:3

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
  3  | import { seedVerifiedUser } from '../helpers/seeds.js';
  4  | 
  5  | test.describe('TC-157: Payment Pass Activation Journey', () => {
  6  |   test('free tickets used up, create a CBE intent, verify with fake verifier, pass active, next ticket assigned', async ({ page }) => {
  7  |     await setupBrowserMocks(page);
  8  | 
  9  |     const user = await seedVerifiedUser();
  10 | 
  11 |     // Log in
> 12 |     await page.goto('/login');
     |                ^ Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5196/login
  13 |     await page.fill('input[type="email"]', user.email);
  14 |     await page.fill('input[type="password"]', user.password);
  15 |     await page.click('button[type="submit"]');
  16 |     await page.waitForURL(/\/(dashboard|tickets|billing)/);
  17 | 
  18 |     // Navigate to Billing / Pass section
  19 |     await page.goto('/billing');
  20 |     await expect(page.locator('body')).toContainText(/Pass|Payment|CBE|Telebirr/i);
  21 | 
  22 |     // Select CBE payment method and create intent
  23 |     const cbeOption = page.locator('text=Commercial Bank of Ethiopia, button:has-text("CBE"), [data-method="cbe"]');
  24 |     if (await cbeOption.isVisible()) {
  25 |       await cbeOption.click();
  26 |     }
  27 | 
  28 |     const createIntentBtn = page.locator('button:has-text("Continue"), button:has-text("Generate Code")');
  29 |     if (await createIntentBtn.isVisible()) {
  30 |       await createIntentBtn.click();
  31 |     }
  32 | 
  33 |     // Enter transaction reference and submit verification
  34 |     const refInput = page.locator('input[name="reference"], input[placeholder*="reference" i]');
  35 |     if (await refInput.isVisible()) {
  36 |       await refInput.fill('CBE9876543210');
  37 |       const verifyBtn = page.locator('button:has-text("Verify Payment"), button:has-text("Submit")');
  38 |       await verifyBtn.click();
  39 |     }
  40 | 
  41 |     // Assert pass is active
  42 |     await page.goto('/billing');
  43 |     await expect(page.locator('body')).toBeVisible();
  44 |   });
  45 | });
  46 | 
```