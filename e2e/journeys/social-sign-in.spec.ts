import { test, expect } from '@playwright/test';
import { seedSocialUser } from '../helpers/seeds.js';
import { API_URL, logInAfterSocialSignIn, newWindow } from '../helpers/session.js';

test.describe('Sign-in with Google: the first visit', () => {
  test('a user without a password accepts the Terms and can go on', async ({ browser }) => {
    const user = await seedSocialUser();
    const page = await newWindow(browser);
    await logInAfterSocialSignIn(page, user.id);

    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: /terms and privacy policy/i })).toBeVisible();
    await expect(page.getByRole('navigation')).toHaveCount(0);

    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Accept and continue' }).click();
    await expect(page.getByRole('heading', { name: /welcome back, google/i })).toBeVisible();

    // The answer is saved, so the user is not asked again.
    await page.reload();
    await expect(page.getByRole('heading', { name: /welcome back, google/i })).toBeVisible();
    const me = await (await page.request.get(`${API_URL}/users/me`)).json();
    expect(me.data.user.termsVersion).toBe('2026-11-01');

    // There is no old password to change, so the page says how to make one.
    await page.goto('/settings');
    const form = page.getByRole('form', { name: 'Change password' });
    await form.getByLabel('Current password').fill('Password123!');
    await form.getByLabel('New password').fill('Password456!');
    await form.getByRole('button', { name: 'Change password' }).click();
    await expect(form.getByText(/your account has no password yet/i)).toBeVisible();
  });
});
