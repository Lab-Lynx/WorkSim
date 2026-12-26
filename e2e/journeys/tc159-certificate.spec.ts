import { test, expect } from '@playwright/test';
import { seedFiveCompletedTicketsUser } from '../helpers/seeds.js';
import { logIn, newWindow } from '../helpers/session.js';

test.describe('TC-159: Certificate', () => {
  test('claim it, then open the public page without an account', async ({ browser }) => {
    const student = await seedFiveCompletedTicketsUser();
    const page = await newWindow(browser);
    await logIn(page, student);

    await page.goto('/certificate');
    await expect(page.getByText('5 of 5')).toBeVisible();
    await page.getByRole('button', { name: 'Claim your certificate' }).click();
    await page.getByLabel('Name on the certificate').fill('Abeba Tesfaye');
    await page.getByRole('button', { name: 'Claim certificate' }).click();
    const card = page.getByRole('article', { name: 'Certificate' });
    await expect(card.getByRole('heading', { name: 'Abeba Tesfaye' })).toBeVisible();

    const linkedIn = await page.getByRole('link', { name: /add to linkedin/i }).getAttribute('href');
    const publicUrl = new URL(new URL(linkedIn!).searchParams.get('certUrl')!);

    const visitor = await newWindow(browser);
    await visitor.goto(publicUrl.pathname);
    await expect(
      visitor.getByRole('heading', { name: 'Certificate of Abeba Tesfaye' }),
    ).toBeVisible();
    await expect(visitor.getByText('Valid', { exact: true })).toBeVisible();
    await expect(visitor.getByText(/not a professional qualification/i)).toBeVisible();
    await expect(visitor.locator('body')).not.toContainText(student.email);
    await expect(visitor.locator('body')).not.toContainText('octocat');
  });
});
