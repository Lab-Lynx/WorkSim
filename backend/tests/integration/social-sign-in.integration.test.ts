import http from 'node:http';
import { createHash } from 'node:crypto';
import bcrypt from 'bcrypt';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

process.env.GOOGLE_SIGNIN_CLIENT_ID = 'google-id';
process.env.GOOGLE_SIGNIN_CLIENT_SECRET = 'google-secret';
process.env.GITHUB_SIGNIN_CLIENT_ID = 'github-id';
process.env.GITHUB_SIGNIN_CLIENT_SECRET = 'github-secret';

vi.mock('../../src/services/email.service.js', () => ({
  sendVerificationEmail: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
}));

const { default: app } = await import('../../src/app.js');
const { prisma } = await import('../../src/config/db.js');
const { env } = await import('../../src/config/env.js');
const { authLimiter, defaultLimiter } = await import(
  '../../src/middlewares/rateLimiter.middleware.js'
);

const EMAIL = 'abeba@example.com';
const GOOGLE_USER = { sub: 'g-1', email: 'Abeba@Example.com', email_verified: true, name: 'Abeba T' };
const GITHUB_USER = { id: 77, login: 'abeba', name: null };
const GITHUB_EMAILS = [
  { email: 'old@example.com', primary: false, verified: true },
  { email: EMAIL, primary: true, verified: true },
];

/** What Google and GitHub answer. No request leaves the test. */
let provider: Record<string, unknown>;
const tokenRequests: URLSearchParams[] = [];
const realFetch = globalThis.fetch;

const fakeFetch: typeof fetch = async (input, init) => {
  const url = String(input);
  if (url.startsWith('http://127.0.0.1')) return realFetch(input, init);
  if (init?.method === 'POST') tokenRequests.push(new URLSearchParams(String(init.body)));
  const answer = provider[url];
  return answer === undefined
    ? Response.json({ message: 'no' }, { status: 500 })
    : Response.json(answer);
};

/** The cookies that a server answer sets. A removed cookie is not in the list. */
const cookiesOf = (response: Response): Record<string, string> =>
  Object.fromEntries(
    response.headers
      .getSetCookie()
      .map((line) => line.split(';')[0]!)
      .map((pair) => [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)])
      .filter(([, value]) => value),
  );
const cookieHeader = (cookies: Record<string, string>) =>
  Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join('; ');

describe('social sign-in', () => {
  let server: http.Server;
  let api: string;

  const open = (path: string, cookies: Record<string, string> = {}) =>
    fetch(`${api}${path}`, { redirect: 'manual', headers: { cookie: cookieHeader(cookies) } });
  const post = (path: string, body: unknown, cookies: Record<string, string> = {}) =>
    fetch(`${api}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: env.CLIENT_URL,
        cookie: cookieHeader(cookies),
      },
      body: JSON.stringify(body),
    });

  /** The whole trip of the browser: to the provider and back. */
  const signIn = async (name: 'google' | 'github', query: Record<string, string> = {}) => {
    const start = await open(`/auth/social/${name}`);
    const authorize = new URL(start.headers.get('location')!);
    const search = new URLSearchParams({
      code: 'code-1',
      state: authorize.searchParams.get('state')!,
      ...query,
    });
    const response = await open(`/auth/social/${name}/callback?${search}`, cookiesOf(start));
    return {
      authorize,
      response,
      location: response.headers.get('location'),
      cookies: cookiesOf(response),
    };
  };
  const failed = (reason: string) => `${env.CLIENT_URL}/login?social=${reason}`;
  const findUser = () => prisma.user.findUnique({ where: { email: EMAIL } });

  beforeAll(async () => {
    vi.stubGlobal('fetch', fakeFetch);
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    api = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/v1`;
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    for (const limiter of [authLimiter, defaultLimiter]) await limiter.resetKey('127.0.0.1');
    await prisma.$executeRaw`TRUNCATE TABLE "User" CASCADE`;
    tokenRequests.length = 0;
    provider = {
      'https://oauth2.googleapis.com/token': { access_token: 'google-token' },
      'https://openidconnect.googleapis.com/v1/userinfo': GOOGLE_USER,
      'https://github.com/login/oauth/access_token': { access_token: 'github-token' },
      'https://api.github.com/user': GITHUB_USER,
      'https://api.github.com/user/emails': GITHUB_EMAILS,
    };
  });

  it('lists only the providers that have both keys', async () => {
    const list = async () =>
      ((await (await open('/auth/providers')).json()) as { data: { providers: string[] } }).data
        .providers;
    expect(await list()).toEqual(['google', 'github']);

    const secret = env.GITHUB_SIGNIN_CLIENT_SECRET;
    env.GITHUB_SIGNIN_CLIENT_SECRET = undefined;
    expect(await list()).toEqual(['google']);
    expect((await open('/auth/social/github')).headers.get('location')).toBe(failed('unavailable'));
    env.GITHUB_SIGNIN_CLIENT_SECRET = secret;
  });

  it('refuses a provider that does not exist', async () => {
    expect((await open('/auth/social/facebook')).headers.get('location')).toBe(
      failed('unavailable'),
    );
  });

  it.each(['google', 'github'] as const)(
    'makes a verified account without a password with %s, and leaves the Terms open',
    async (name) => {
      const { authorize, location, cookies } = await signIn(name);

      expect(location).toBe(`${env.CLIENT_URL}/dashboard`);
      const user = await findUser();
      expect(user).toMatchObject({ passwordHash: null, termsAcceptedAt: null, role: 'user' });
      expect(user!.emailVerifiedAt).toBeInstanceOf(Date);

      const me = await open('/users/me', cookies);
      expect(me.status).toBe(200);

      // PKCE: the provider gets the hash first, and the secret only from our server.
      const sent = tokenRequests[0]!;
      expect(
        createHash('sha256').update(sent.get('code_verifier')!).digest('base64url'),
      ).toBe(authorize.searchParams.get('code_challenge'));
      expect(authorize.searchParams.get('redirect_uri')).toBe(sent.get('redirect_uri'));
      expect(sent.get('redirect_uri')).toMatch(`/api/v1/auth/social/${name}/callback`);
      expect(authorize.searchParams.get('scope')).not.toContain('repo');
    },
  );

  it('opens the same account the next time, even when the email there changed', async () => {
    await signIn('google');
    provider['https://openidconnect.googleapis.com/v1/userinfo'] = {
      ...GOOGLE_USER,
      email: 'new@example.com',
      email_verified: false,
    };
    expect((await signIn('google')).location).toBe(`${env.CLIENT_URL}/dashboard`);
    expect(await prisma.user.count()).toBe(1);
    expect((await findUser())!.email).toBe(EMAIL);
  });

  it('links to a verified account with the same email, and keeps its password', async () => {
    const passwordHash = await bcrypt.hash('my-password', 4);
    const user = await prisma.user.create({
      data: {
        email: EMAIL,
        name: 'Abeba',
        passwordHash,
        emailVerifiedAt: new Date(),
        termsAcceptedAt: new Date(),
        termsVersion: '1',
      },
    });

    await signIn('google');
    await signIn('github');

    expect(await prisma.socialAccount.count({ where: { userId: user.id } })).toBe(2);
    expect(await findUser()).toMatchObject({ passwordHash, name: 'Abeba', termsVersion: '1' });
  });

  it('locks out a stranger who registered the email first', async () => {
    const stranger = await post('/auth/register', {
      name: 'Stranger',
      email: EMAIL,
      password: 'known-password',
      acceptTerms: true,
    });
    expect(stranger.status).toBe(201);
    const before = (await findUser())!;
    await prisma.gitHubConnection.create({
      data: {
        userId: before.id,
        githubUserId: '1',
        githubLogin: 'stranger',
        accessTokenEncrypted: 'x',
        scope: 'repo',
      },
    });

    await signIn('google');

    expect(await findUser()).toMatchObject({
      id: before.id,
      name: 'Abeba T',
      passwordHash: null,
      termsAcceptedAt: null,
    });
    expect(await prisma.gitHubConnection.count()).toBe(0);
    const login = await post('/auth/login', { email: EMAIL, password: 'known-password' });
    expect(login.status).toBe(401);
    const refresh = await post('/auth/refresh', {}, cookiesOf(stranger));
    expect(refresh.status).toBe(401);
  });

  it('does not trust an email that the provider did not verify', async () => {
    provider['https://openidconnect.googleapis.com/v1/userinfo'] = {
      ...GOOGLE_USER,
      email_verified: false,
    };
    expect((await signIn('google')).location).toBe(failed('email_not_verified'));

    provider['https://api.github.com/user/emails'] = [
      { email: EMAIL, primary: true, verified: false },
      { email: 'old@example.com', primary: false, verified: true },
    ];
    const github = await signIn('github');
    expect(github.location).toBe(failed('email_not_verified'));
    expect(github.cookies).toEqual({});
    expect(await prisma.user.count()).toBe(0);
  });

  it('refuses a disabled account, linked or not', async () => {
    await prisma.user.create({
      data: { email: EMAIL, emailVerifiedAt: new Date(), disabledAt: new Date() },
    });
    const first = await signIn('google');
    expect(first.location).toBe(failed('disabled'));
    expect(first.cookies.accessToken).toBeUndefined();
    expect(await prisma.socialAccount.count()).toBe(0);

    await prisma.user.update({ where: { email: EMAIL }, data: { disabledAt: null } });
    await signIn('google');
    await prisma.user.update({ where: { email: EMAIL }, data: { disabledAt: new Date() } });
    expect((await signIn('google')).location).toBe(failed('disabled'));
  });

  it('refuses a callback that did not start in this browser', async () => {
    expect((await signIn('google', { state: 'other' })).location).toBe(failed('expired'));
    const noCookie = await open('/auth/social/google/callback?code=c&state=s');
    expect(noCookie.headers.get('location')).toBe(failed('expired'));
    expect(tokenRequests).toHaveLength(0);
  });

  it('removes its cookie, and never shows it to scripts', async () => {
    const start = await open('/auth/social/google');
    expect(start.headers.getSetCookie()[0]).toMatch(
      /^socialFlow_google=.+HttpOnly; SameSite=Lax$/,
    );
    const { response } = await signIn('google');
    expect(response.headers.getSetCookie()).toContainEqual(
      expect.stringMatching(/^socialFlow_google=;.*1970/),
    );
  });

  it('sends the user back after "cancel" and after a provider problem', async () => {
    expect((await signIn('google', { error: 'access_denied' })).location).toBe(failed('cancelled'));
    expect((await signIn('google', { error: 'server_error' })).location).toBe(failed('failed'));

    // GitHub answers 200 with an error in the body.
    provider['https://github.com/login/oauth/access_token'] = { error: 'bad_verification_code' };
    expect((await signIn('github')).location).toBe(failed('failed'));
    delete provider['https://openidconnect.googleapis.com/v1/userinfo'];
    expect((await signIn('google')).location).toBe(failed('failed'));
  });

  it('makes one account when two sign-ins arrive together', async () => {
    const results = await Promise.all([signIn('google'), signIn('google'), signIn('github')]);
    for (const { location } of results) expect(location).toBe(`${env.CLIENT_URL}/dashboard`);
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.socialAccount.count()).toBe(2);
  });

  it('gives an account without a password a password with "Forgot password"', async () => {
    const { cookies } = await signIn('google');
    const change = await post(
      '/auth/change-password',
      { currentPassword: 'anything', newPassword: 'new-password' },
      cookies,
    );
    expect(change.status).toBe(400);
    expect(((await change.json()) as { message: string }).message).toMatch(/forgot password/i);
    expect((await post('/auth/login', { email: EMAIL, password: 'x' })).status).toBe(401);

    const { requestPasswordReset, resetPassword } = await import(
      '../../src/services/auth.service.js'
    );
    const { sendPasswordResetEmail } = await import('../../src/services/email.service.js');
    await requestPasswordReset(EMAIL);
    await resetPassword(vi.mocked(sendPasswordResetEmail).mock.calls[0]![1], 'new-password');

    expect((await post('/auth/login', { email: EMAIL, password: 'new-password' })).status).toBe(200);
    expect((await signIn('google')).location).toBe(`${env.CLIENT_URL}/dashboard`);
  });
});
