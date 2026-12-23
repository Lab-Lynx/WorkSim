import http from 'node:http';
import { createHash } from 'node:crypto';
import bcrypt from 'bcrypt';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

process.env.GOOGLE_SIGNIN_CLIENT_ID = 'google-id';
process.env.GOOGLE_SIGNIN_CLIENT_SECRET = 'google-secret';
process.env.GITHUB_SIGNIN_CLIENT_ID = 'github-id';
process.env.GITHUB_SIGNIN_CLIENT_SECRET = 'github-secret';

vi.mock('../../src/integrations/github.js', async (original) => ({
  ...(await original<typeof import('../../src/integrations/github.js')>()),
  createStarterRepository: vi.fn(async ({ repoName }: { repoName: string }) => ({
    githubRepoId: `new-${repoName}`,
    fullName: `abeba/${repoName}`,
    defaultBranch: 'main',
  })),
}));
vi.mock('../../src/services/email.service.js', async (original) => ({
  ...(await original<typeof import('../../src/services/email.service.js')>()),
  sendVerificationEmail: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
}));

const { default: app } = await import('../../src/app.js');
const { prisma } = await import('../../src/config/db.js');
const { env } = await import('../../src/config/env.js');
const { hashToken } = await import('../../src/lib/crypto/token-hash.js');
const { encryptGitHubToken } = await import('../../src/lib/crypto/github-token.js');
const authService = await import('../../src/services/auth.service.js');
const emailService = await import('../../src/services/email.service.js');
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
  const signIn = async (
    name: 'google' | 'github',
    query: Record<string, string> = {},
    from?: string,
  ) => {
    const wanted = from === undefined ? '' : `?${new URLSearchParams({ from })}`;
    const start = await open(`/auth/social/${name}${wanted}`);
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

  describe('when a stranger registered the email first and never verified it', () => {
    const PASSWORD = 'known-password';
    const connection = (userId: string) => ({
      userId,
      githubUserId: '1',
      githubLogin: 'someone',
      accessTokenEncrypted: encryptGitHubToken('token'),
      scope: 'repo',
    });
    const inOneHour = () => new Date(Date.now() + 3_600_000);

    /** The stranger is logged in and has everything that an account can have. */
    const strangerMovesIn = async () => {
      const registered = await post('/auth/register', {
        name: 'Stranger',
        email: EMAIL,
        password: PASSWORD,
        acceptTerms: true,
      });
      expect(registered.status).toBe(201);
      const { id } = (await findUser())!;
      await prisma.gitHubConnection.create({ data: connection(id) });
      await prisma.gitHubOAuthState.create({
        data: { userId: id, stateHash: hashToken('old-state'), expiresAt: inOneHour() },
      });
      await prisma.passwordResetToken.create({
        data: { userId: id, tokenHash: hashToken('old-reset'), expiresAt: inOneHour() },
      });
      const repo = await prisma.starterRepo.create({
        data: {
          userId: id,
          starterTemplate: 'react',
          githubRepoId: 'stranger-repo',
          fullName: 'someone/work-simulator',
          defaultBranch: 'main',
        },
      });
      await prisma.ticket.create({
        data: { userId: id, starterRepoId: repo.id, templateKey: 'card', content: {} },
      });
      return { id, cookies: cookiesOf(registered) };
    };

    it('gives the owner a new account and leaves nothing of the stranger in it', async () => {
      const stranger = await strangerMovesIn();
      const { location, cookies } = await signIn('google');
      expect(location).toBe(`${env.CLIENT_URL}/dashboard`);

      const owner = (await findUser())!;
      expect(owner.id).not.toBe(stranger.id);
      expect(owner).toMatchObject({ name: 'Abeba T', passwordHash: null, termsAcceptedAt: null });
      expect(owner.emailVerifiedAt).toBeInstanceOf(Date);
      for (const count of await Promise.all([
        prisma.ticket.count({ where: { userId: owner.id } }),
        prisma.starterRepo.count({ where: { userId: owner.id } }),
        prisma.gitHubConnection.count(),
        prisma.gitHubOAuthState.count(),
        prisma.emailVerificationToken.count(),
        prisma.passwordResetToken.count(),
        prisma.refreshToken.count({ where: { userId: stranger.id, revokedAt: null } }),
      ])) {
        expect(count).toBe(0);
      }

      const old = await prisma.user.findUniqueOrThrow({ where: { id: stranger.id } });
      expect(old.email).toBe(`replaced-${stranger.id}@replaced.invalid`);
      expect(old.emailVerifiedAt).toBeNull();
      expect(old.disabledAt).toBeInstanceOf(Date);
      expect(old.disabledReason).toMatch(/^Replaced/);

      // The access token of the stranger is still valid as a token.
      expect((await open('/users/me', stranger.cookies)).status).toBe(403);
      expect((await open('/github/connect', stranger.cookies)).status).toBe(403);
      expect((await post('/auth/refresh', {}, stranger.cookies)).status).toBe(401);
      expect((await post('/auth/login', { email: EMAIL, password: PASSWORD })).status).toBe(401);
      const callback = await open('/github/callback?state=old-state&code=c');
      expect(callback.headers.get('location')).toContain('reason=state_invalid');

      // The owner can use the same track.
      await prisma.gitHubConnection.create({ data: connection(owner.id) });
      const repo = await post('/github/repo', { starterTemplate: 'react' }, cookies);
      expect(repo.status).toBe(201);
      expect(await prisma.starterRepo.count({ where: { userId: owner.id } })).toBe(1);
    });

    it('refuses late writes of requests that started before', async () => {
      const { id } = await strangerMovesIn();
      const before = (await findUser())!;
      await signIn('google');
      const disabled = { statusCode: 403, code: 'ACCOUNT_DISABLED' };

      await expect(authService.changePassword(id, PASSWORD, 'other-password')).rejects.toMatchObject(
        disabled,
      );
      const { refreshToken } = await authService.issueTokens(before);
      await expect(authService.rotateRefreshToken(refreshToken)).rejects.toMatchObject(disabled);
      const late = { userId: id, expiresAt: inOneHour() };
      await prisma.passwordResetToken.create({ data: { ...late, tokenHash: hashToken('late') } });
      await expect(authService.resetPassword('late', 'other-password')).rejects.toMatchObject(
        disabled,
      );
      await prisma.emailVerificationToken.create({
        data: { ...late, tokenHash: hashToken('late') },
      });
      await expect(authService.verifyEmail('late')).rejects.toMatchObject(disabled);

      expect(await prisma.user.findUnique({ where: { id } })).toMatchObject({
        passwordHash: before.passwordHash,
        emailVerifiedAt: null,
      });
      expect((await findUser())!.passwordHash).toBeNull();
    });

    it('keeps the new account clean when everything happens at the same moment', async () => {
      const { id, cookies } = await strangerMovesIn();
      await Promise.all([
        signIn('google'),
        signIn('github'),
        post(
          '/auth/change-password',
          { currentPassword: PASSWORD, newPassword: 'other-password' },
          cookies,
        ),
        post('/auth/refresh', {}, cookies),
        post('/auth/login', { email: EMAIL, password: PASSWORD }),
        authService.resetPassword('old-reset', 'other-password').catch(() => undefined),
      ]);

      const owner = (await findUser())!;
      expect(owner.id).not.toBe(id);
      expect(owner.passwordHash).toBeNull();
      expect(await prisma.user.count()).toBe(2);
      expect(await prisma.socialAccount.count({ where: { userId: owner.id } })).toBe(2);
      // One for each sign-in of the owner.
      expect(await prisma.refreshToken.count({ where: { userId: owner.id } })).toBe(2);
    });

    it('never sends an email to the old account', async () => {
      const { id } = await strangerMovesIn();
      await signIn('google');
      const { email } = await prisma.user.findUniqueOrThrow({ where: { id } });
      vi.mocked(emailService.sendPasswordResetEmail).mockClear();
      vi.mocked(emailService.sendVerificationEmail).mockClear();

      await authService.requestPasswordReset(email);
      await authService.resendVerificationEmail(email);
      expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
      expect(emailService.sendVerificationEmail).not.toHaveBeenCalled();

      const send = vi.spyOn(emailService.emailProvider, 'send');
      await emailService.sendPaymentResultEmail({ to: email, status: 'approved' });
      expect(send).not.toHaveBeenCalled();
    });
  });

  it('goes back to the page that the user wanted', async () => {
    const wanted = '/tickets/1?tab=submissions';
    expect((await signIn('google', {}, wanted)).location).toBe(`${env.CLIENT_URL}${wanted}`);

    const cancelled = new URL((await signIn('google', { error: 'access_denied' }, wanted)).location!);
    expect(cancelled.pathname).toBe('/login');
    expect(Object.fromEntries(cancelled.searchParams)).toEqual({
      social: 'cancelled',
      from: wanted,
    });
  });

  it('never goes to another website, also when the cookie was changed', async () => {
    for (const from of ['//evil.example', 'https://evil.example', '/\\evil.example']) {
      expect((await signIn('google', {}, from)).location).toBe(`${env.CLIENT_URL}/dashboard`);
    }

    const start = await open('/auth/social/google');
    const state = new URL(start.headers.get('location')!).searchParams.get('state')!;
    const evil = Buffer.from('//evil.example').toString('base64url');
    const back = await open(`/auth/social/google/callback?code=c&state=${state}`, {
      socialFlow_google: `${state}.verifier.${evil}`,
    });
    expect(back.headers.get('location')).toBe(`${env.CLIENT_URL}/dashboard`);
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
