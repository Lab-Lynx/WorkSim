import { test, expect } from '@playwright/test';
import { seedAdminUser, seedUserWithoutFreeTickets } from '../helpers/seeds.js';
import { logIn, newWindow } from '../helpers/session.js';

test.describe('TC-158: A person checks the payment', () => {
  test('the checking service is down, an admin approves, the user has a pass', async ({
    browser,
  }) => {
    const user = await seedUserWithoutFreeTickets();
    const userPage = await newWindow(browser);
    await logIn(userPage, user);
    const reference = `DOWN${Date.now()}`;

    await userPage.goto('/billing');
    await userPage.getByRole('button', { name: 'Pay with Telebirr' }).click();
    await userPage.getByLabel('Transaction reference').fill(reference);
    await userPage.getByRole('button', { name: 'Verify payment' }).click();
    await expect(userPage.getByText(/we will review it by hand/i)).toBeVisible();

    const adminPage = await newWindow(browser);
    await logIn(adminPage, await seedAdminUser());
    await adminPage.goto('/admin/payments');
    await adminPage
      .getByRole('row')
      .filter({ hasText: user.email })
      .getByRole('link')
      .click();
    await expect(adminPage.getByText(reference).first()).toBeVisible();
    await adminPage.getByRole('button', { name: 'Approve' }).click();
    const dialog = adminPage.getByRole('alertdialog');
    await dialog.getByLabel('Note (optional)').fill('Seen in the Telebirr app');
    await dialog.getByRole('button', { name: 'Approve' }).click();
    await expect(adminPage.getByText('Succeeded')).toBeVisible();

    await adminPage.goto('/admin/audit');
    await expect(adminPage.getByText('Seen in the Telebirr app').first()).toBeVisible();

    await userPage.reload();
    await expect(userPage.getByText(/your pass is active until/i).first()).toBeVisible();
  });
});
