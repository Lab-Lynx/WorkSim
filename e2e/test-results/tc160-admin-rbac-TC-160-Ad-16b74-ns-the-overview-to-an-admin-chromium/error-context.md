# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tc160-admin-rbac.spec.ts >> TC-160: Admin RBAC & Overview Journey >> admin API rejects a logged-in non-admin with 403 and returns the overview to an admin
- Location: journeys/tc160-admin-rbac.spec.ts:15:3

# Error details

```
Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5196/login
Call log:
  - navigating to "http://localhost:5196/login", waiting until "load"

```

# Test source

```ts
  1  | import { test, expect, type Page } from '@playwright/test';
  2  | import { seedVerifiedUser, seedAdminUser, type SeededUser } from '../helpers/seeds.js';
  3  | 
  4  | const API_URL = process.env.VITE_API_URL || 'http://localhost:3000/api/v1';
  5  | 
  6  | async function login(page: Page, user: SeededUser): Promise<void> {
> 7  |   await page.goto('/login');
     |              ^ Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5196/login
  8  |   await page.fill('input[type="email"]', user.email);
  9  |   await page.fill('input[type="password"]', user.password);
  10 |   await page.click('button[type="submit"]');
  11 |   await page.waitForURL((url) => url.pathname !== '/login');
  12 | }
  13 | 
  14 | test.describe('TC-160: Admin RBAC & Overview Journey', () => {
  15 |   test('admin API rejects a logged-in non-admin with 403 and returns the overview to an admin', async ({ browser }) => {
  16 |     const userContext = await browser.newContext();
  17 |     await login(await userContext.newPage(), await seedVerifiedUser());
  18 |     const denied = await userContext.request.get(`${API_URL}/admin/overview`);
  19 |     expect(denied.status()).toBe(403);
  20 |     expect((await denied.json()).code).toBe('ADMIN_ONLY');
  21 | 
  22 |     const adminContext = await browser.newContext();
  23 |     await login(await adminContext.newPage(), await seedAdminUser());
  24 |     const allowed = await adminContext.request.get(`${API_URL}/admin/overview`);
  25 |     expect(allowed.status()).toBe(200);
  26 | 
  27 |     await userContext.close();
  28 |     await adminContext.close();
  29 |   });
  30 | 
  31 |   // The frontend has no /admin page yet, so it renders 404 for everyone.
  32 |   // Change test.fixme to test once the page exists.
  33 |   test.fixme('non-admin opens /admin and sees 403 page; admin opens it and sees overview', async ({ browser }) => {
  34 |     const userContext = await browser.newContext();
  35 |     const userPage = await userContext.newPage();
  36 |     await login(userPage, await seedVerifiedUser());
  37 |     await userPage.goto('/admin');
  38 |     await expect(userPage.locator('body')).toContainText(/403|Forbidden|Access Denied|Not Authorized/i);
  39 | 
  40 |     const adminContext = await browser.newContext();
  41 |     const adminPage = await adminContext.newPage();
  42 |     await login(adminPage, await seedAdminUser());
  43 |     await adminPage.goto('/admin');
  44 |     await expect(adminPage.locator('body')).toContainText(/overview/i);
  45 | 
  46 |     await userContext.close();
  47 |     await adminContext.close();
  48 |   });
  49 | });
  50 | 
```