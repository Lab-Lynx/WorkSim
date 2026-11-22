import type { Page, Route } from '@playwright/test';

/**
 * Intercept and mock external services in Playwright journeys (Doc 17 §17.1, §17.10).
 * - Mocked GitHub OAuth
 * - Fake Verify.ET responses
 */
export async function setupBrowserMocks(page: Page): Promise<void> {
  // Mock GitHub OAuth redirect
  await page.route('**/github.com/login/oauth/authorize**', async (route: Route) => {
    const url = new URL(route.request().url());
    const state = url.searchParams.get('state');
    const redirectUri = url.searchParams.get('redirect_uri') || 'http://localhost:3000/api/v1/github/callback';

    // Emulate GitHub redirecting back to app callback with authorization code
    await route.fulfill({
      status: 302,
      headers: {
        Location: `${redirectUri}?code=mock_github_code_12345&state=${state || ''}`,
      },
    });
  });

  // Mock Verify.ET API calls if routed from frontend
  await page.route('**/api.verify.et/**', async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 'success',
        matched: true,
        amount: '450.00',
        currency: 'ETB',
        paidAt: new Date().toISOString(),
      }),
    });
  });
}
