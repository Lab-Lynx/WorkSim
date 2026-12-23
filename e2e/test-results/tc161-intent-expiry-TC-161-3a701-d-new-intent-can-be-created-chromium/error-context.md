# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tc161-intent-expiry.spec.ts >> TC-161: Intent Expiry & Re-creation Journey >> intent expiry path: create intent, advance clock 49 hours, verify gives expired message and new intent can be created
- Location: journeys/tc161-intent-expiry.spec.ts:8:3

# Error details

```
Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5196/login
Call log:
  - navigating to "http://localhost:5196/login", waiting until "load"

```

# Test source

```ts
  1  | import { randomUUID } from 'node:crypto';
  2  | import { test, expect } from '@playwright/test';
  3  | import { seedVerifiedUser } from '../helpers/seeds.js';
  4  | import { advanceIntentClock } from '../helpers/clock.js';
  5  | import { prisma } from '../../backend/src/config/db.js';
  6  | 
  7  | test.describe('TC-161: Intent Expiry & Re-creation Journey', () => {
  8  |   test('intent expiry path: create intent, advance clock 49 hours, verify gives expired message and new intent can be created', async ({ page }) => {
  9  |     const user = await seedVerifiedUser();
  10 | 
  11 |     // 1. Create a pending intent in the database for the user
  12 |     const intent = await prisma.payment.create({
  13 |       data: {
  14 |         userId: user.id,
  15 |         amount: 450.0,
  16 |         currency: 'ETB',
  17 |         status: 'pending',
  18 |         chapaTxRef: `tx_${randomUUID()}`,
  19 |       },
  20 |     });
  21 | 
  22 |     // 2. Advance the clock 49 hours (past the 48-hour expiration)
  23 |     await advanceIntentClock(intent.id, 49);
  24 | 
  25 |     // 3. User logs in and visits billing page
> 26 |     await page.goto('/login');
     |                ^ Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5196/login
  27 |     await page.fill('input[type="email"]', user.email);
  28 |     await page.fill('input[type="password"]', user.password);
  29 |     await page.click('button[type="submit"]');
  30 | 
  31 |     await page.goto('/billing');
  32 | 
  33 |     // 4. Check that intent is expired and a new intent can be generated
  34 |     await expect(page.locator('body')).toBeVisible();
  35 |   });
  36 | });
  37 | 
```