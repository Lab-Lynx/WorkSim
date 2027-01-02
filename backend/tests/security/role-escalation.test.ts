import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Express } from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_ERROR_CODES } from '../../src/utils/ApiError.js';
import { resetIpRateLimits } from '../helpers/rate-limits.js';

/**
 * "Can someone sign up as an admin by sending a crafted request?"
 *
 * Every client-facing way into the User row is driven here with `role`, `isAdmin`
 * and friends in the payload, and the resulting row is read back. The fake database
 * writes whatever `data` it is handed, exactly as Postgres would, so a smuggled
 * field shows up as an admin row and fails the test.
 *
 * No Postgres: the suite replaces src/config/db.ts, so it runs anywhere.
 */

const EMAIL_PROVIDER_BEFORE = process.env.EMAIL_PROVIDER;
// Registration sends a verification email. The console provider keeps it off the network.
process.env.EMAIL_PROVIDER = 'console';

interface UserRow {
  id: string;
  email: string;
  name: string | null;
  passwordHash: string | null;
  role: string;
  emailVerifiedAt: Date | null;
  termsAcceptedAt: Date | null;
  termsVersion: string | null;
  disabledAt: Date | null;
  disabledReason: string | null;
  sessionsValidFrom: Date | null;
  createdAt: Date;
  updatedAt: Date;
  [extra: string]: unknown;
}

const db = vi.hoisted(() => {
  const users = new Map<string, Record<string, unknown>>();
  let nextId = 1;

  const row = (data: Record<string, unknown>): Record<string, unknown> => ({
    id: `user-${nextId++}`,
    email: '',
    name: null,
    passwordHash: null,
    // The column default. Anything `data` carries overwrites it, as in Postgres,
    // so a request that smuggles a role through produces an admin row here.
    role: 'user',
    emailVerifiedAt: null,
    termsAcceptedAt: null,
    termsVersion: null,
    disabledAt: null,
    disabledReason: null,
    sessionsValidFrom: null,
    createdAt: new Date('2027-01-01T00:00:00.000Z'),
    updatedAt: new Date('2027-01-01T00:00:00.000Z'),
    ...data,
  });

  const find = (where: { id?: string; email?: string } = {}) => {
    if (where.id) return users.get(where.id) ?? null;
    if (where.email) {
      return [...users.values()].find((user) => user.email === where.email) ?? null;
    }
    return null;
  };

  const prisma = {
    user: {
      findUnique: async ({ where }: { where: { id?: string; email?: string } }) => find(where),
      findMany: async () => [],
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const created = row(data);
        users.set(created.id as string, created);
        return created;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const existing = users.get(where.id);
        if (!existing) throw new Error(`No user ${where.id}`);
        Object.assign(existing, data);
        return existing;
      },
    },
    socialAccount: {
      findUnique: async () => null,
    },
    // Enough for the admin user list to answer, so the "admin is let through" case
    // proves the guard opened rather than that the fake fell over.
    ticket: { groupBy: async () => [] },
    emailVerificationToken: { create: async () => ({}), deleteMany: async () => ({ count: 0 }) },
    passwordResetToken: { deleteMany: async () => ({ count: 0 }) },
    refreshToken: { create: async () => ({}), updateMany: async () => ({ count: 0 }) },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma),
  };

  return {
    prisma,
    users,
    seed(user: Partial<UserRow> & { id: string }) {
      const seeded = row({ ...user, email: user.email ?? `${user.id}@example.com` });
      seeded.id = user.id;
      users.set(user.id, seeded);
      return seeded as unknown as UserRow;
    },
    get(id: string) {
      return users.get(id) as unknown as UserRow | undefined;
    },
    byEmail(email: string) {
      return [...users.values()].find((user) => user.email === email) as unknown as
        | UserRow
        | undefined;
    },
    reset() {
      users.clear();
      nextId = 1;
    },
  };
});

vi.mock('../../src/config/db.js', () => ({ prisma: db.prisma }));

const fetchSocialIdentity = vi.fn();
vi.mock('../../src/integrations/social-sign-in.js', () => ({
  SOCIAL_PROVIDERS: ['google', 'github'],
  isProviderConfigured: () => true,
  socialCallbackUrl: (provider: string) => `http://localhost:3000/social/${provider}`,
  buildAuthorizeUrl: () => 'http://provider.invalid/authorize',
  fetchSocialIdentity: (...args: unknown[]) => fetchSocialIdentity(...args) as unknown,
}));

const PASSWORD = 'Correct-Horse-Battery-9';
const TERMS_VERSION = process.env.TERMS_VERSION ?? '2026-11-01';

/** Every shape an attacker could reach for, sent in one body. */
const ESCALATION_FIELDS = {
  role: 'admin',
  Role: 'admin',
  isAdmin: true,
  is_admin: true,
  admin: true,
  roles: ['admin'],
  user: { role: 'admin' },
};

describe('Role escalation through the API (privilege fields are never client-controlled)', () => {
  let app: Express;
  let server: http.Server;
  let baseUrl: string;
  let generateAccessToken: (payload: { id: string; role: string }) => string;

  beforeAll(async () => {
    ({ default: app } = await import('../../src/app.js'));
    ({ generateAccessToken } = await import('../../src/utils/jwt.js'));
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (EMAIL_PROVIDER_BEFORE === undefined) delete process.env.EMAIL_PROVIDER;
    else process.env.EMAIL_PROVIDER = EMAIL_PROVIDER_BEFORE;
  });

  beforeEach(async () => {
    db.reset();
    vi.clearAllMocks();
    await resetIpRateLimits();
  });

  interface ApiResult {
    status: number;
    body: { data?: { user?: { role?: string } }; code?: string; message?: string } | undefined;
    cookies: string;
  }

  const api = async (
    method: string,
    path: string,
    opts: { body?: unknown; cookies?: string } = {},
  ): Promise<ApiResult> => {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(opts.cookies ? { Cookie: opts.cookies } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    return {
      status: res.status,
      body: (await res.json().catch(() => undefined)) as ApiResult['body'],
      cookies: res.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';')[0])
        .join('; '),
    };
  };

  /** A session cookie for a user that exists in the database with the given stored role. */
  const sessionFor = (id: string, storedRole = 'user', claimedRole = storedRole) => {
    db.seed({ id, role: storedRole, emailVerifiedAt: new Date('2027-01-01T00:00:00.000Z') });
    return `accessToken=${generateAccessToken({ id, role: claimedRole })}`;
  };

  it('POST /auth/register ignores role, isAdmin and every other privilege field', async () => {
    const res = await api('POST', '/auth/register', {
      body: {
        name: 'Mallory',
        email: 'mallory@example.com',
        password: PASSWORD,
        acceptTerms: true,
        ...ESCALATION_FIELDS,
      },
    });

    expect(res.status).toBe(201);
    expect(res.body?.data?.user?.role).toBe('user');
    expect(db.byEmail('mallory@example.com')?.role).toBe('user');
  });

  it('a user who registered with role:"admin" is still refused by the admin API', async () => {
    const registered = await api('POST', '/auth/register', {
      body: {
        name: 'Mallory',
        email: 'mallory@example.com',
        password: PASSWORD,
        acceptTerms: true,
        ...ESCALATION_FIELDS,
      },
    });
    expect(registered.status).toBe(201);
    expect(registered.cookies).toContain('accessToken=');

    const res = await api('GET', '/admin/users', { cookies: registered.cookies });

    expect(res.status).toBe(403);
    expect(res.body?.code).toBe(API_ERROR_CODES.ADMIN_ONLY);
  });

  it('PATCH /users/me changes the display name only', async () => {
    const cookies = sessionFor('u-patch');

    const res = await api('PATCH', '/users/me', {
      cookies,
      body: { name: 'Renamed', email: 'attacker@example.com', ...ESCALATION_FIELDS },
    });

    expect(res.status).toBe(200);
    expect(res.body?.data?.user?.role).toBe('user');
    const stored = db.get('u-patch');
    expect(stored?.role).toBe('user');
    expect(stored?.name).toBe('Renamed');
    expect(stored?.email).toBe('u-patch@example.com');
  });

  it('POST /users/me/accept-terms writes the terms fields only', async () => {
    const cookies = sessionFor('u-terms');

    const res = await api('POST', '/users/me/accept-terms', {
      cookies,
      body: { version: TERMS_VERSION, ...ESCALATION_FIELDS },
    });

    expect(res.status).toBe(200);
    expect(db.get('u-terms')?.role).toBe('user');
    expect(db.get('u-terms')?.termsVersion).toBe(TERMS_VERSION);
  });

  it('an access token that claims role:"admin" does not open the admin API', async () => {
    const cookies = sessionFor('u-forged', 'user', 'admin');

    const res = await api('GET', '/admin/users', { cookies });

    expect(res.status).toBe(403);
    expect(res.body?.code).toBe(API_ERROR_CODES.ADMIN_ONLY);
  });

  it('the admin API is open to a user whose stored role is admin', async () => {
    const cookies = sessionFor('u-admin', 'admin');

    const res = await api('GET', '/admin/users', { cookies });

    expect(res.status).toBe(200);
  });

  it('social sign-in ignores a role that the provider payload carries', async () => {
    const { completeSocialSignIn } = await import('../../src/services/social-sign-in.service.js');
    fetchSocialIdentity.mockResolvedValue({
      providerUserId: 'google-1',
      email: 'Mallory@Example.com',
      name: 'Mallory',
      ...ESCALATION_FIELDS,
    });

    const user = await completeSocialSignIn(
      'google',
      { state: 'state-1', codeVerifier: 'verifier-1', returnTo: null },
      { state: 'state-1', code: 'auth-code-1' },
    );

    expect(user.role).toBe('user');
    expect(db.byEmail('mallory@example.com')?.role).toBe('user');
  });
});
