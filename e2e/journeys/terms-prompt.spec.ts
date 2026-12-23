import { test, expect } from '@playwright/test';
import { seedUserWithoutTerms } from '../helpers/seeds.js';
import { logIn, newWindow } from '../helpers/session.js';

test.describe('FR-107: Terms prompt and FR-106: feedback', () => {
  test('an old user accepts once with the keyboard, then sends feedback', async ({ browser }) => {
    const page = await newWindow(browser);
    await logIn(page, await seedUserWithoutTerms());

    await page.goto('/billing');
    await expect(page.getByRole('heading', { name: /terms and privacy policy/i })).toBeVisible();
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await page.getByRole('checkbox').focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Billing', level: 1 })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Billing', level: 1 })).toBeVisible();

    await page.getByRole('button', { name: 'Send feedback' }).click();
    await page.getByLabel('Your message').fill('I like it');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByText(/thank you/i)).toBeVisible();
  });
});
