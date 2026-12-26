import { expect, type Browser, type Page } from '@playwright/test';
import { setupBrowserMocks } from './mocks.js';
import { getUserById, issueTokens } from '../../backend/src/services/auth.service.js';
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

/** The same cookies that the backend sets after Google or GitHub sent the user back. */
export async function logInAfterSocialSignIn(page: Page, userId: string): Promise<void> {
  const { accessToken, refreshToken } = await issueTokens(await getUserById(userId));
  const cookie = { domain: new URL(API_URL).hostname, httpOnly: true, sameSite: 'Lax' as const };
  await page.context().addCookies([
    { ...cookie, name: 'accessToken', value: accessToken, path: '/' },
    { ...cookie, name: 'refreshToken', value: refreshToken, path: '/api/v1/auth' },
  ]);
}
