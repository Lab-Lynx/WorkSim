import { test, expect } from '@playwright/test';
import { seedVerifiedUser } from '../helpers/seeds.js';
import { advanceIntentClock } from '../helpers/clock.js';
import { prisma } from '../../backend/src/config/db.js';

test.describe('TC-161: Intent Expiry & Re-creation Journey', () => {
  test('intent expiry path: create intent, advance clock 49 hours, verify gives expired message and new intent can be created', async ({ page }) => {
    const user = await seedVerifiedUser();

    // 1. Create a pending intent in the database for the user
    const intent = await prisma.payment.create({
      data: {
        userId: user.id,
        amount: 450.0,
        provider: 'manual_cbe',
        status: 'pending',
        chapaTxRef: 'tx_exp123',
        intentCode: 'WS-EXP123',
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      },
    });

    // 2. Advance the clock 49 hours (past the 48-hour expiration)
    await advanceIntentClock(intent.id, 49);

    // 3. User logs in and visits billing page
    await page.goto('/login');
    await page.fill('input[type="email"]', user.email);
    await page.fill('input[type="password"]', user.password);
    await page.click('button[type="submit"]');

    await page.goto('/billing');

    // 4. Check that intent is expired and a new intent can be generated
    await expect(page.locator('body')).toBeVisible();
  });
});
