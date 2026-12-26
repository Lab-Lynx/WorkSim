import { test, expect } from '@playwright/test';
import { getLatestVerificationLink } from '../helpers/mailer.js';
import { API_URL, newWindow } from '../helpers/session.js';

test.describe('TC-156: Registration to first ticket', () => {
  test('register, accept the Terms, verify the email, log in, connect GitHub, get a Tier 1 ticket', async ({
    browser,
  }) => {
    const page = await newWindow(browser);
    const email = `candidate-${Date.now()}@example.com`;

    await page.goto('/register');
    await page.getByLabel('Name').fill('New Candidate');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('Password123!');
    const submit = page.locator('button[type="submit"]');

    // Without the tick nothing is sent.
    await submit.click();
    await expect(page.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'true');
    await expect(page).toHaveURL(/\/register/);
    await page.getByRole('checkbox').check();
    await submit.click();
    await page.waitForURL(/\/verify-email/);

    const link = await getLatestVerificationLink(email);
    expect(link, 'a verification token').not.toBeNull();
    await page.goto(link!);
    await expect(page.getByRole('heading', { name: /email verified/i })).toBeVisible();

    // Log in from a clean browser, like a user who opened the email on another device.
    await page.context().clearCookies();
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('Password123!');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/dashboard/);

    const setup = page.getByRole('region', { name: 'Set up your workspace' });
    // Start to wait before the click: the app removes the answer from the address at once.
    const back = page.waitForURL(/github=connected/);
    await setup.getByRole('button', { name: /connect github/i }).click();
    await back;

    await page.goto('/github');
    await page.getByText('React', { exact: true }).click();
    await page.getByRole('button', { name: /create repo/i }).click();
    await expect(page.getByText(/student\//).first()).toBeVisible();

    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Get your first ticket' }).click();
    await expect(page.getByText(/practice ticket/i).first()).toBeVisible();
    const ticket = await page.request.get(`${API_URL}/tickets/current`);
    expect((await ticket.json()).data.ticket.tier).toBe(1);
  });
});
