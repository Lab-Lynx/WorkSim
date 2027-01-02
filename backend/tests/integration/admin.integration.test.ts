import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Prisma, TicketStatus } from '@prisma/client';
import app from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';
import { clearOverviewCache } from '../../src/services/admin-overview.service.js';
import { generateAccessToken } from '../../src/utils/jwt.js';
import { resetIpRateLimits } from '../helpers/rate-limits.js';

/** Admin users, audit log and feedback on a real database (Doc 17 §17.5 and §17.11). */
const DAY = 24 * 60 * 60 * 1000;
const PASSWORD = 'Correct-horse-1';
const REASON = 'Shared the account';
const NO_TICKETS = { assigned: 0, in_progress: 0, submitted_v1: 0, resubmitted: 0, done: 0, abandoned: 0 };

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the test reads a JSON answer
type Json = any;

describe('admin users, audit log and feedback', () => {
  let server: http.Server;
  let baseUrl: string;
  let passwordHash: string;
  let admin: User;

  const truncate = () =>
    prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "PaymentAttempt", "Payment", "PayeeAccount", "Subscription", "Certificate", "Evaluation", "Submission", "MentorMessage", "Ticket", "GitHubConnection", "RefreshToken", "AuditLog", "FeedbackMessage", "User" CASCADE',
    );

  beforeAll(async () => {
    passwordHash = await bcrypt.hash(PASSWORD, 4);
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  });

  afterAll(async () => {
    await truncate();
    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncate();
    await resetIpRateLimits();
    clearOverviewCache();
    // Older than every other user, so it is always last in the list.
    admin = await createUser({ role: 'admin', name: 'Ada Admin', createdAt: new Date('2020-01-01') });
  });

  const createUser = (data: Partial<Prisma.UserUncheckedCreateInput> = {}) =>
    prisma.user.create({
      data: { email: `${randomUUID()}@example.com`, passwordHash, emailVerifiedAt: new Date(), ...data },
    });
  type User = Awaited<ReturnType<typeof createUser>>;

  const send = async (method: string, path: string, cookie: string | null, body?: unknown) => {
    const response = await fetch(baseUrl + path, {
      method,
      headers: {
        Origin: env.CLIENT_URL,
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: response.status,
      json: (await response.json()) as Json,
      cookies: response.headers.getSetCookie().map((value) => value.split(';')[0]!),
    };
  };
  const cookieOf = (user: User) => `accessToken=${generateAccessToken({ id: user.id, role: user.role })}`;
  const get = (path: string, user = admin) => send('GET', path, cookieOf(user));
  const post = (path: string, body?: unknown, user = admin) => send('POST', path, cookieOf(user), body);

  const createPayment = (userId: string, data: Partial<Prisma.PaymentUncheckedCreateInput> = {}) =>
    prisma.payment.create({
      data: { userId, chapaTxRef: randomUUID(), amount: '450', currency: 'ETB', ...data },
    });
  const createCertificate = (userId: string, revokedAt: Date | null = null) =>
    prisma.certificate.create({
      data: {
        userId, publicId: randomUUID().slice(0, 32), displayName: 'A', taskCount: 5, averageScore: '80',
        rubricAverages: {}, taskSummaries: [], revokedAt,
      },
    });
  /** A ticket with one evaluation. A score makes it attempt 2. */
  const createTicket = async (
    userId: string,
    { status = 'done', score, flags, evidence = {}, tier = 2, createdAt }: {
      status?: TicketStatus; score?: string; flags?: object; evidence?: object | null; tier?: number; createdAt?: Date;
    } = {},
  ) => {
    const ticket = await prisma.ticket.create({
      data: { userId, templateKey: 'react-add-button', status, content: tier ? { tier } : {}, createdAt },
    });
    if (score !== undefined || flags) {
      const submission = await prisma.submission.create({
        data: {
          ticketId: ticket.id, attempt: score === undefined ? 1 : 2, status: 'completed',
          prNumber: 1, headSha: 'a', diff: 'd', ...(evidence ? { evidence } : {}),
        },
      });
      const part = score === undefined ? null : 50;
      await prisma.evaluation.create({
        data: {
          submissionId: submission.id, feedback: 'ok', totalScore: score ?? null,
          requirementsMetScore: part, correctnessTestsScore: part, codeQualityScore: part, problemSolvingScore: part,
          communicationBreakdown: { mentorQuestions: 50, prAndCommits: 40, tips: [], flags },
        },
      });
    }
    return ticket;
  };
  const auditRows = () => prisma.auditLog.findMany({ orderBy: { createdAt: 'asc' } });
  const ids = (json: Json): string[] => json.data.items.map((item: { id: string }) => item.id);

  /** Each case makes its own record, so an admin really gets 200. Payments are tested in their own file. */
  const endpoints: [method: 'GET' | 'POST', name: string, prepare: () => Promise<{ path: string; body?: unknown }>][] = [
    ['GET', '/admin/overview', async () => ({ path: '/admin/overview' })],
    ['GET', '/admin/payments', async () => ({ path: '/admin/payments' })],
    ['GET', '/admin/payments/:id', async () => ({
      path: `/admin/payments/${(await createPayment((await createUser()).id)).id}`,
    })],
    ['POST', '/admin/payments/:id/approve', async () => ({
      path: `/admin/payments/${(await createPayment((await createUser()).id, { status: 'under_review' })).id}/approve`,
    })],
    ['POST', '/admin/payments/:id/reject', async () => ({
      path: `/admin/payments/${(await createPayment((await createUser()).id, { status: 'under_review' })).id}/reject`,
      body: { reason: REASON },
    })],
    ['GET', '/admin/users', async () => ({ path: '/admin/users' })],
    ['GET', '/admin/users/:id', async () => ({ path: `/admin/users/${(await createUser()).id}` })],
    ['POST', '/admin/users/:id/disable', async () => ({
      path: `/admin/users/${(await createUser()).id}/disable`,
      body: { reason: REASON },
    })],
    ['POST', '/admin/users/:id/enable', async () => ({
      path: `/admin/users/${(await createUser({ disabledAt: new Date() })).id}/enable`,
    })],
    ['POST', '/admin/certificates/:id/revoke', async () => ({
      path: `/admin/certificates/${(await createCertificate((await createUser()).id)).id}/revoke`,
      body: { reason: REASON },
    })],
    ['GET', '/admin/audit-log', async () => ({ path: '/admin/audit-log' })],
    ['GET', '/admin/feedback', async () => ({ path: '/admin/feedback' })],
    ['GET', '/admin/contact-messages', async () => ({ path: '/admin/contact-messages' })],
  ];

  it.each(endpoints)('TC-73: %s %s is only for an active admin', async (method, _name, prepare) => {
    const { path, body } = await prepare();
    const as = async (user: User | null) => {
      const { status, json } = await send(method, path, user && cookieOf(user), body);
      return [status, json.code];
    };
    expect(await as(null)).toEqual([401, undefined]);
    expect(await as(await createUser({ emailVerifiedAt: null }))).toEqual([403, 'ADMIN_ONLY']);
    expect(await as(await createUser())).toEqual([403, 'ADMIN_ONLY']);
    expect(await as(await createUser({ role: 'admin', disabledAt: new Date() }))).toEqual([403, 'ACCOUNT_DISABLED']);
    // Last, because it changes the record. It also proves that the others changed nothing.
    expect(await as(admin)).toEqual([200, undefined]);
  });

  it('TC-74: the role comes from the database, so removing it works at once', async () => {
    const other = await createUser({ role: 'admin' });
    expect((await get('/admin/users', other)).status).toBe(200);
    await prisma.user.update({ where: { id: other.id }, data: { role: 'user' } });
    expect((await get('/admin/users', other)).json.code).toBe('ADMIN_ONLY');
  });

  describe('user list (EP-45)', () => {
    it('shows each user with their own pass, tickets and certificate', async () => {
      const now = Date.now();
      const busy = await createUser({ name: 'Busy', createdAt: new Date('2026-02-01') });
      const plain = await createUser({ emailVerifiedAt: null, disabledAt: new Date(), createdAt: new Date('2026-01-01') });
      const end = new Date(now + 5 * DAY);
      await prisma.subscription.createMany({
        data: [
          { userId: busy.id, status: 'canceled', currentPeriodEnd: end },
          { userId: busy.id, status: 'active', currentPeriodEnd: new Date(now + 2 * DAY) },
          { userId: plain.id, status: 'active', currentPeriodEnd: new Date(now - DAY) },
        ],
      });
      await createTicket(busy.id);
      await createTicket(busy.id);
      await createTicket(busy.id, { status: 'abandoned' });
      await createTicket(plain.id, { status: 'assigned' });
      await createCertificate(busy.id);

      const { json } = await get('/admin/users');

      expect(json.data).toEqual({
        items: [
          {
            id: busy.id, name: 'Busy', email: busy.email, verified: true, role: 'user', disabled: false,
            passEndsAt: end.toISOString(), ticketCounts: { ...NO_TICKETS, done: 2, abandoned: 1 }, certificate: true,
          },
          {
            id: plain.id, name: null, email: plain.email, verified: false, role: 'user', disabled: true,
            passEndsAt: null, ticketCounts: { ...NO_TICKETS, assigned: 1 }, certificate: false,
          },
          {
            id: admin.id, name: 'Ada Admin', email: admin.email, verified: true, role: 'admin', disabled: false,
            passEndsAt: null, ticketCounts: NO_TICKETS, certificate: false,
          },
        ],
        nextCursor: null,
      });
    });

    it('TC-78: finds by part of the email or the name, in any letter case', async () => {
      const abebe = await createUser({ email: 'abebe@example.com', name: 'Abebe Bikila' });
      const sara = await createUser({ email: 'sara@other.org', name: null });
      const find = async (q: string) => ids((await get(`/admin/users?q=${encodeURIComponent(q)}`)).json);

      expect(await find('ABEBE@')).toEqual([abebe.id]);
      expect(await find('  bikILA ')).toEqual([abebe.id]);
      expect(await find('Other.org')).toEqual([sara.id]);
      expect(await find('nobody')).toEqual([]);
      expect(await find('  ')).toHaveLength(3);
    });

    it('%, _ and \\ in the search mean the character itself', async () => {
      const byName: Record<string, string> = {};
      for (const name of ['a_b', 'axb', 'a%b', 'a\\b', 'ab']) byName[name] = (await createUser({ name })).id;
      const find = async (q: string) => ids((await get(`/admin/users?q=${encodeURIComponent(q)}`)).json);

      expect(await find('a_b')).toEqual([byName['a_b']]);
      expect(await find('a%b')).toEqual([byName['a%b']]);
      expect(await find('a\\b')).toEqual([byName['a\\b']]);
      expect(await find('%')).toEqual([byName['a%b']]);
      expect(await find('\\')).toEqual([byName['a\\b']]);
    });

    it('TC-78: pages show every user once, also when times are equal and new users sign up', async () => {
      const at = (day: number) => new Date(Date.UTC(2026, 0, day));
      for (const day of [1, 2, 2, 2, 3]) await createUser({ name: 'Page Test', createdAt: at(day) });
      const all = ids((await get('/admin/users?q=page+test')).json);
      expect(all).toHaveLength(5);

      const seen: string[] = [];
      let cursor = '';
      do {
        const { json } = await get(`/admin/users?q=page+test&limit=2${cursor && `&cursor=${cursor}`}`);
        expect(json.data.items.length).toBeLessThanOrEqual(2);
        seen.push(...ids(json));
        cursor = json.data.nextCursor;
        await createUser({ name: 'Page Test', createdAt: at(20) });
      } while (cursor);

      expect(seen).toEqual(all);
    });
  });

  it('EP-45: needs the same number of queries for one user as for many', async () => {
    const query = vi.spyOn(pg.Client.prototype, 'query');
    const count = async () => {
      query.mockClear();
      await get('/admin/users');
      return query.mock.calls.length;
    };
    try {
      await createTicket(admin.id);
      const forOne = await count();
      for (let i = 0; i < 5; i++) await createTicket((await createUser()).id);
      expect(forOne).toBeGreaterThan(0);
      expect(await count()).toBe(forOne);
    } finally {
      query.mockRestore();
    }
  });

  describe('user detail (EP-46)', () => {
    it('adds tickets, the average of final scores, payments and the certificate', async () => {
      const user = await createUser({ name: 'Abebe', disabledAt: new Date(), disabledReason: REASON });
      const at = (day: number) => new Date(Date.UTC(2026, 0, day));
      const first = await createTicket(user.id, { score: '70.01', tier: 1, createdAt: at(1) });
      const second = await createTicket(user.id, { score: '80', createdAt: at(2) });
      const third = await createTicket(user.id, { score: '80', createdAt: at(3) });
      // Scored but not finished: not a final score, and not in the average.
      const open = await createTicket(user.id, { status: 'resubmitted', score: '10', tier: 0, createdAt: at(4) });
      const payment = await createPayment(user.id, { externalRef: 'FT12345678', status: 'succeeded' });
      const certificate = await createCertificate(user.id, new Date());

      const { status, json } = await get(`/admin/users/${user.id}`);

      const ticket = (id: string, tier: number | null, finalScore: number | null, state = 'done') => ({
        id, templateKey: 'react-add-button', status: state, tier, finalScore,
      });
      expect(status).toBe(200);
      expect(json.data.user).toEqual({
        id: user.id, name: 'Abebe', email: user.email, verified: true, role: 'user', disabled: true,
        disabledReason: REASON, passEndsAt: null,
        ticketCounts: { ...NO_TICKETS, done: 3, resubmitted: 1 },
        // 230.01 / 3 = 76.67
        averageScore: '76.67',
        tickets: [
          ticket(open.id, null, null, 'resubmitted'),
          ticket(third.id, 2, 80),
          ticket(second.id, 2, 80),
          ticket(first.id, 1, 70.01),
        ],
        payments: [
          {
            id: payment.id, user: { id: user.id, name: 'Abebe', email: user.email }, provider: 'chapa',
            amount: '450.00', currency: 'ETB', status: 'succeeded', reference: 'FT12345678',
            createdAt: payment.createdAt.toISOString(),
          },
        ],
        certificate: {
          id: certificate.id, publicId: certificate.publicId,
          issuedAt: certificate.issuedAt.toISOString(), status: 'revoked',
        },
        integrityFlags: [],
      });
    });

    it('is empty for a new user, and 404 for an unknown one', async () => {
      const user = await createUser();
      expect((await get(`/admin/users/${user.id}`)).json.data.user).toMatchObject({
        averageScore: null, tickets: [], payments: [], certificate: null, disabledReason: null, integrityFlags: [],
      });
      expect((await get(`/admin/users/${randomUUID()}`)).status).toBe(404);
      expect((await get('/admin/users/nope')).status).toBe(400);
    });

    it('never shows a password hash or a token', async () => {
      const user = await createUser({ passwordHash: 'SECRET-password' });
      await prisma.refreshToken.create({
        data: { userId: user.id, tokenHash: 'SECRET-refresh', expiresAt: new Date(Date.now() + DAY) },
      });
      await prisma.gitHubConnection.create({
        data: { userId: user.id, githubUserId: '1', githubLogin: 'a', accessTokenEncrypted: 'SECRET-github', scope: 'repo' },
      });
      for (const path of ['/admin/users', `/admin/users/${user.id}`]) {
        const { json } = await get(path);
        expect(JSON.stringify(json)).toContain(user.id);
        expect(JSON.stringify(json)).not.toMatch(/SECRET|passwordHash|token/i);
      }
    });

    it('shows integrity flags, and only for tickets that match every part of the rule', async () => {
      const user = await createUser();
      const silent = { zeroMentorMessages: true, missingPrDescription: true };
      const flagged = await createTicket(user.id, { score: '90', flags: silent });
      const suspicious = await createTicket(user.id, { flags: { suspiciousText: true } });
      await createTicket(user.id, { score: '89.99', flags: silent });
      await createTicket(user.id, { score: '95', flags: { ...silent, zeroMentorMessages: false } });
      await createTicket(user.id, { score: '95', flags: { ...silent, missingPrDescription: false } });
      // Made before we saved the PR text, so we do not know if it was short.
      await createTicket(user.id, { score: '95', flags: silent, evidence: null });
      await createTicket((await createUser()).id, { score: '95', flags: { ...silent, suspiciousText: true } });

      const { json } = await get(`/admin/users/${user.id}`);

      expect(json.data.user.integrityFlags).toEqual([
        { type: 'suspicious_text', ticketId: suspicious.id },
        { type: 'high_score_no_communication', ticketId: flagged.id },
      ]);
    });
  });

  describe('revoke a certificate (EP-49)', () => {
    it('TC-81: the public page shows it as revoked, without the reason, and there is one audit row', async () => {
      const { id, publicId } = await createCertificate((await createUser()).id);
      const publicStatus = async () => (await send('GET', `/public/certificates/${publicId}`, null)).json;
      expect((await publicStatus()).data.status).toBe('valid');

      const { json } = await post(`/admin/certificates/${id}/revoke`, { reason: ' Copied\u0000 work ' });
      expect(json.data).toEqual({ revoked: true });

      const shown = await publicStatus();
      expect(shown.data.status).toBe('revoked');
      expect(JSON.stringify(shown)).not.toContain('Copied');

      expect(await post(`/admin/certificates/${id}/revoke`, { reason: REASON })).toMatchObject({
        status: 409,
        json: { code: 'ALREADY_DECIDED' },
      });
      expect(await auditRows()).toMatchObject([
        { actorId: admin.id, action: 'certificate.revoke', targetId: id, note: 'Copied work' },
      ]);
    });

    it('needs a reason and a certificate that exists', async () => {
      const { id } = await createCertificate((await createUser()).id);
      expect((await post(`/admin/certificates/${id}/revoke`)).status).toBe(400);
      expect((await post(`/admin/certificates/${id}/revoke`, { reason: 'no' })).status).toBe(400);
      expect((await post(`/admin/certificates/${randomUUID()}/revoke`, { reason: REASON })).status).toBe(404);
      expect(await auditRows()).toEqual([]);
    });
  });

  describe('disable and enable (EP-47, EP-48)', () => {
    it('enable ends a session that was left behind by a login at the moment of the block', async () => {
      const user = await createUser({ disabledAt: new Date() });
      await prisma.refreshToken.create({
        data: { userId: user.id, tokenHash: randomUUID(), expiresAt: new Date(Date.now() + DAY) },
      });
      expect((await post(`/admin/users/${user.id}/enable`)).status).toBe(200);
      expect(await prisma.refreshToken.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
    });

    const login = (user: User) => send('POST', '/auth/login', null, { email: user.email, password: PASSWORD });

    it('TC-79, TC-167: a disabled user cannot log in, refresh or use an old access token', async () => {
      const user = await createUser();
      const session = await login(user);
      expect(session.status).toBe(200);
      const access = session.cookies.find((cookie) => cookie.startsWith('accessToken='))!;
      const refresh = session.cookies.find((cookie) => cookie.startsWith('refreshToken='))!;
      expect((await send('GET', '/users/me', access)).status).toBe(200);

      const { status, json } = await post(`/admin/users/${user.id}/disable`, { reason: `  ${REASON} ` });

      expect(status).toBe(200);
      expect(json.data).toEqual({ disabled: true });
      expect(await login(user)).toMatchObject({ status: 403, json: { code: 'ACCOUNT_DISABLED' } });
      expect((await send('POST', '/auth/refresh', refresh)).status).toBe(401);
      expect(await send('GET', '/users/me', access)).toMatchObject({
        status: 403, json: { code: 'ACCOUNT_DISABLED' },
      });
      expect(await prisma.refreshToken.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
      expect(await prisma.user.findUnique({ where: { id: user.id } })).toMatchObject({
        disabledAt: expect.any(Date), disabledReason: REASON,
      });

      expect((await post(`/admin/users/${user.id}/enable`)).json.data).toEqual({ enabled: true });

      expect((await login(user)).status).toBe(200);
      // The session from before stays ended.
      expect((await send('POST', '/auth/refresh', refresh)).status).toBe(401);
      expect(await prisma.user.findUnique({ where: { id: user.id } })).toMatchObject({
        disabledAt: null, disabledReason: null,
      });
    });

    it('does not end the sessions of other users', async () => {
      const [user, other] = [await createUser(), await createUser()];
      await login(other);
      await post(`/admin/users/${user.id}/disable`, { reason: REASON });
      expect(await prisma.refreshToken.count({ where: { userId: other.id, revokedAt: null } })).toBe(1);
      expect((await login(other)).status).toBe(200);
    });

    it('TC-76: writes who, what, which user and why', async () => {
      const user = await createUser();
      await post(`/admin/users/${user.id}/disable`, { reason: REASON });
      await post(`/admin/users/${user.id}/enable`, { reason: 'It was a mistake' });
      const row = { actorId: admin.id, targetType: 'user', targetId: user.id };
      expect(await auditRows()).toMatchObject([
        { ...row, action: 'user.disable', note: REASON },
        { ...row, action: 'user.enable', note: 'It was a mistake' },
      ]);
    });

    it('TC-80: an admin cannot disable their own account, but can disable another admin', async () => {
      expect((await post(`/admin/users/${admin.id}/disable`, { reason: REASON })).status).toBe(400);
      expect((await get('/admin/users')).status).toBe(200);
      expect(await auditRows()).toEqual([]);

      const other = await createUser({ role: 'admin' });
      expect((await post(`/admin/users/${other.id}/disable`, { reason: REASON })).status).toBe(200);
      expect((await get('/admin/users', other)).json.code).toBe('ACCOUNT_DISABLED');
    });

    it('a second equal request is 409, keeps the first reason and writes no audit row', async () => {
      const user = await createUser();
      expect(await post(`/admin/users/${user.id}/enable`)).toMatchObject({
        status: 409, json: { code: 'ALREADY_DECIDED' },
      });
      const answers = await Promise.all(
        ['First reason', 'Second reason'].map((reason) => post(`/admin/users/${user.id}/disable`, { reason })),
      );
      expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);

      const rows = await auditRows();
      expect(rows).toHaveLength(1);
      const { disabledReason } = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(disabledReason).toBe(rows[0]!.note);
    });

    it('changes nothing when the audit row cannot be saved', async () => {
      const active = await createUser();
      await login(active);
      const disabled = await createUser({ disabledAt: new Date(), disabledReason: REASON });
      await prisma.$executeRawUnsafe('ALTER TABLE "AuditLog" ADD CONSTRAINT "test_no_rows" CHECK (false)');
      try {
        expect((await post(`/admin/users/${active.id}/disable`, { reason: REASON })).status).toBe(500);
        expect((await post(`/admin/users/${disabled.id}/enable`)).status).toBe(500);
      } finally {
        await prisma.$executeRawUnsafe('ALTER TABLE "AuditLog" DROP CONSTRAINT "test_no_rows"');
      }
      expect((await prisma.user.findUniqueOrThrow({ where: { id: active.id } })).disabledAt).toBeNull();
      expect(await prisma.refreshToken.count({ where: { userId: active.id, revokedAt: null } })).toBe(1);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: disabled.id } })).disabledReason).toBe(REASON);
    });

    it('needs a reason to disable, and a user that exists', async () => {
      const user = await createUser();
      for (const body of [undefined, {}, { reason: 'abc' }, { reason: '   a   ' }, { reason: 'a'.repeat(501) }]) {
        expect((await post(`/admin/users/${user.id}/disable`, body)).status).toBe(400);
      }
      expect((await post(`/admin/users/${randomUUID()}/disable`, { reason: REASON })).status).toBe(404);
      expect((await post(`/admin/users/${randomUUID()}/enable`)).status).toBe(404);
      expect(await auditRows()).toEqual([]);
    });

    it('TC-165: other fields in the body change nothing', async () => {
      const user = await createUser();
      const extra = { role: 'admin', status: 'x', userId: admin.id, actorId: user.id, emailVerifiedAt: null };
      expect((await post(`/admin/users/${user.id}/disable`, { reason: REASON, ...extra })).status).toBe(200);
      expect((await post(`/admin/users/${user.id}/enable`, extra)).status).toBe(200);
      expect(await prisma.user.findUnique({ where: { id: user.id } })).toMatchObject({
        role: 'user', emailVerifiedAt: user.emailVerifiedAt, disabledAt: null,
      });
      expect((await auditRows()).map((row) => [row.actorId, row.targetId])).toEqual([
        [admin.id, user.id],
        [admin.id, user.id],
      ]);
    });
  });

  describe('audit log (EP-50)', () => {
    const at = (day: number) => new Date(Date.UTC(2026, 0, day));
    const seed = (data: Partial<Prisma.AuditLogCreateManyInput>[]) =>
      prisma.auditLog.createMany({
        data: data.map((row) => ({ action: 'user.disable', targetType: 'user', targetId: 'u', ...row })),
      });

    it('is newest first, with the name of the admin and without metadata', async () => {
      await seed([
        { createdAt: at(1), action: 'admin.grant', metadata: { secret: 'x' } },
        { createdAt: at(3), actorId: admin.id, note: 'Why' },
        { createdAt: at(2), actorId: randomUUID() },
      ]);
      const { json } = await get('/admin/audit-log');
      const row = { id: expect.any(String), action: 'user.disable', targetType: 'user', targetId: 'u', note: null, actor: null };
      expect(json.data).toEqual({
        items: [
          { ...row, createdAt: at(3).toISOString(), note: 'Why', actor: { id: admin.id, name: 'Ada Admin' } },
          { ...row, createdAt: at(2).toISOString() },
          { ...row, createdAt: at(1).toISOString(), action: 'admin.grant' },
        ],
        nextCursor: null,
      });
    });

    it('filters by a known action, and keeps the filter on the next page', async () => {
      await seed([
        { createdAt: at(1), action: 'payment.approve', targetId: 'p1' },
        { createdAt: at(2) },
        { createdAt: at(3), action: 'payment.approve', targetId: 'p3' },
      ]);
      const first = (await get('/admin/audit-log?action=payment.approve&limit=1')).json.data;
      expect(first.items).toMatchObject([{ targetId: 'p3' }]);
      const second = (await get(`/admin/audit-log?action=payment.approve&limit=1&cursor=${first.nextCursor}`)).json.data;
      expect(second.items).toMatchObject([{ targetId: 'p1' }]);
      expect(second.nextCursor).toBeNull();
      expect((await get('/admin/audit-log?action=user.delete')).status).toBe(400);
    });

    it('TC-77: has no way to change or delete a row', async () => {
      await seed([{}]);
      const [row] = await auditRows();
      for (const method of ['PUT', 'PATCH', 'DELETE']) {
        for (const path of ['/admin/audit-log', `/admin/audit-log/${row!.id}`]) {
          expect((await send(method, path, cookieOf(admin), { note: 'x' })).status).toBe(404);
        }
      }
      expect(await auditRows()).toEqual([row]);
    });
  });

  it('EP-57, TC-170: the feedback list gives the text as it was sent, with the user', async () => {
    const user = await createUser();
    const message = '<img src=x onerror=alert(1)>';
    await post('/feedback', { message, page: '/tickets' }, user);
    await prisma.feedbackMessage.create({ data: { message: 'old', createdAt: new Date('2026-01-01') } });

    const { json } = await get('/admin/feedback?limit=1');

    expect(json.data.items).toEqual([
      { id: expect.any(String), user: { id: user.id, email: user.email }, page: '/tickets', message, createdAt: expect.any(String) },
    ]);
    const next = (await get(`/admin/feedback?limit=1&cursor=${json.data.nextCursor}`)).json.data;
    expect(next).toMatchObject({ items: [{ message: 'old', user: null, page: null }], nextCursor: null });
  });

  describe('list filters', () => {
    it('TC-166: injection strings are normal text in q, and 400 in the other filters', async () => {
      const user = await createUser({ name: "O'Neil; DROP" });
      for (const text of ["' OR '1'='1", '\'; DROP TABLE "User"; --', "') UNION SELECT 1 --", '${7*7}', '\u0000', '\ud83d']) {
        // encodeURIComponent refuses half an emoji, URLSearchParams does not.
        const value = new URLSearchParams({ v: text }).toString().slice(2);
        const { status, json } = await get(`/admin/users?q=${value}`);
        expect(status).toBe(200);
        // A null character is removed, so nothing is left to search for.
        expect(json.data.items).toHaveLength(text === '\u0000' ? 2 : 0);
        for (const path of [`users?cursor=${value}`, `audit-log?cursor=${value}`, `audit-log?action=${value}`, `feedback?cursor=${value}`]) {
          expect((await get(`/admin/${path}`)).status).toBe(400);
        }
      }
      expect(ids((await get(`/admin/users?q=${encodeURIComponent("o'neil; drop")}`)).json)).toEqual([user.id]);
    });

    it('every list orders rows of the same time by ID, so a page never depends on luck', async () => {
      const createdAt = new Date('2026-01-01');
      for (let i = 0; i < 6; i++) {
        await createUser({ createdAt });
        await prisma.feedbackMessage.create({ data: { message: 'a', createdAt } });
        await prisma.auditLog.create({
          data: { action: 'user.enable', targetType: 'user', targetId: 'u', createdAt },
        });
      }
      for (const list of ['users', 'audit-log', 'feedback']) {
        const found = ids((await get(`/admin/${list}?limit=6`)).json);
        expect(found).toHaveLength(6);
        expect(found).toEqual([...found].sort().reverse());
      }
    });

    it.each(['users', 'audit-log', 'feedback'])('%s: an unknown cursor is an empty page, a bad limit is 400', async (list) => {
      const { status, json } = await get(`/admin/${list}?cursor=${randomUUID()}`);
      expect([status, json.data]).toEqual([200, { items: [], nextCursor: null }]);
      expect((await get(`/admin/${list}?limit=51`)).status).toBe(400);
      expect((await get(`/admin/${list}?limit=0`)).status).toBe(400);
    });
  });
});
