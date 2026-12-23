import { test, expect } from '@playwright/test';
import { seedUserWithoutFreeTickets } from '../helpers/seeds.js';
import { logIn, newWindow } from '../helpers/session.js';

test.describe('TC-157: Free tickets are used, then a pass', () => {
  test('no more tickets, pay with CBE, the pass is active, the next ticket comes', async ({
    browser,
  }) => {
    const page = await newWindow(browser);
    await logIn(page, await seedUserWithoutFreeTickets());

    await page.goto('/billing');
    await expect(page.getByText('You used all your free tickets', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Pay with CBE' }).click();
    await expect(page.getByText('1000123456789')).toBeVisible();

    // A wrong reference: the user stays here and can try again.
    const reference = page.getByLabel('Transaction reference');
    await reference.fill(`NONE${Date.now()}`);
    await page.getByRole('button', { name: 'Verify payment' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByText(/your pass is active/i)).toHaveCount(0);

    await reference.fill(`FT${Date.now()}`);
    await page.getByRole('button', { name: 'Verify payment' }).click();
    await expect(page.getByText(/your pass is active until/i).first()).toBeVisible();

    await page.goto('/dashboard');
    await page.getByRole('button', { name: /get .*ticket/i }).first().click();
    await expect(page.getByText(/practice ticket/i).first()).toBeVisible();
  });
});
