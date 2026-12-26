import { test, expect } from '@playwright/test';
import { expireIntent } from '../helpers/clock.js';
import { seedUserWithoutFreeTickets } from '../helpers/seeds.js';
import { logIn, newWindow } from '../helpers/session.js';

test.describe('TC-161: A payment request that ended', () => {
  test('says that it expired, and a new request can be made', async ({ browser }) => {
    const user = await seedUserWithoutFreeTickets();
    const page = await newWindow(browser);
    await logIn(page, user);

    await page.goto('/billing');
    await page.getByRole('button', { name: 'Pay with CBE' }).click();
    const reference = page.getByLabel('Transaction reference');
    await reference.fill(`FT${Date.now()}`);
    await expireIntent(user.id);
    await page.getByRole('button', { name: 'Verify payment' }).click();
    await expect(page.getByText(/this payment request expired/i).first()).toBeVisible();

    await page.getByRole('button', { name: 'Pay with CBE' }).click();
    await expect(page.getByLabel('Transaction reference')).toBeVisible();
  });
});
