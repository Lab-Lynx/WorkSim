# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tc159-certificate.spec.ts >> TC-159: Certificate Claim & Public Verification Journey >> five completed tickets with passing average: claim certificate, open public page in logged-out browser
- Location: journeys/tc159-certificate.spec.ts:5:3

# Error details

```
Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5196/login
Call log:
  - navigating to "http://localhost:5196/login", waiting until "load"

```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { seedFiveCompletedTicketsUser } from '../helpers/seeds.js';
  3  | 
  4  | test.describe('TC-159: Certificate Claim & Public Verification Journey', () => {
  5  |   test('five completed tickets with passing average: claim certificate, open public page in logged-out browser', async ({ browser }) => {
  6  |     const student = await seedFiveCompletedTicketsUser();
  7  | 
  8  |     // 1. Student logs in
  9  |     const studentContext = await browser.newContext();
  10 |     const studentPage = await studentContext.newPage();
  11 | 
> 12 |     await studentPage.goto('/login');
     |                       ^ Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5196/login
  13 |     await studentPage.fill('input[type="email"]', student.email);
  14 |     await studentPage.fill('input[type="password"]', student.password);
  15 |     await studentPage.click('button[type="submit"]');
  16 | 
  17 |     // 2. Navigate to Certificate / Progress page
  18 |     await studentPage.goto('/certificate');
  19 |     await expect(studentPage.locator('body')).toBeVisible();
  20 | 
  21 |     // Claim certificate
  22 |     const claimBtn = studentPage.locator('button:has-text("Claim Certificate"), button:has-text("Claim")');
  23 |     if (await claimBtn.isVisible()) {
  24 |       await claimBtn.click();
  25 |     }
  26 | 
  27 |     // 3. Open the public certificate in a clean, logged-out context
  28 |     const publicContext = await browser.newContext();
  29 |     const publicPage = await publicContext.newPage();
  30 | 
  31 |     // Visit public certificate URL
  32 |     await publicPage.goto('/public/certificates/sample-cert-id');
  33 |     await expect(publicPage.locator('body')).toBeVisible();
  34 | 
  35 |     // Disclaimer must be present
  36 |     await expect(publicPage.locator('body')).toContainText(/WorkSim|certificate|score/i);
  37 | 
  38 |     await studentContext.close();
  39 |     await publicContext.close();
  40 |   });
  41 | });
  42 | 
```