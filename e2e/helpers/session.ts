import { expect, type Browser, type Page } from '@playwright/test';
import { setupBrowserMocks } from './mocks.js';
import type { SeededUser } from './seeds.js';

export const API_URL = process.env.VITE_API_URL || 'http://localhost:3000/api/v1';

/** A new browser window without cookies, and without the internet. */
export async function newWindow(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  await setupBrowserMocks(context);
  return context.newPage();
}

/** Gets the session cookies without the login page. TC-156 tests the page itself. */
export async function logIn(page: Page, user: SeededUser): Promise<void> {
  const response = await page.request.post(`${API_URL}/auth/login`, {
    data: { email: user.email, password: user.password },
  });
  expect(response.status(), 'login').toBe(200);
}
