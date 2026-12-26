import type { BrowserContext } from '@playwright/test';

/**
 * The browser may only talk to the local app. GitHub's "Authorize" page is skipped: it sends the
 * user back at once, like a user who clicks "Authorize". The backend has its own fakes
 * (fake-outside.mjs).
 */
export async function setupBrowserMocks(context: BrowserContext): Promise<void> {
  await context.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  );
  await context.route('https://github.com/login/oauth/authorize**', (route) => {
    const params = new URL(route.request().url()).searchParams;
    const callback = new URL(params.get('redirect_uri')!);
    callback.searchParams.set('code', 'fake-code');
    callback.searchParams.set('state', params.get('state') ?? '');
    return route.fulfill({ status: 302, headers: { Location: callback.href } });
  });
}
