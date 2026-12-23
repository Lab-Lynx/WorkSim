import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Prisma } from '@prisma/client';
import app from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';
import { clearOverviewCache, getAdminOverview } from '../../src/services/admin-overview.service.js';
import { generateAccessToken } from '../../src/utils/jwt.js';
import { resetIpRateLimits } from '../helpers/rate-limits.js';

/** EP-40 on a real database (TC-82 to TC-86, TC-181). */
const DAY = 24 * 60 * 60 * 1000;
const at = (date: string) => new Date(`${date}T12:00:00Z`);
const RANGE = '?from=2026-11-01&to=2026-11-03';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the test reads a JSON answer
type Json = any;

describe('admin overview (EP-40)', () => {
  let server: http.Server;
  let baseUrl: string;
  let adminId: string;

  const truncate = () =>
    prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "PaymentAttempt", "Payment", "Subscription", "Certificate", "Evaluation", "Submission", "MentorMessage", "Ticket", "StarterRepo", "GitHubConnection", "EmailLog", "AiUsageLog", "AuditLog", "User" CASCADE',
    );

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/admin/overview`;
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
    // Registered long before every range in these tests, so it is never counted.
    adminId = (await createUser(at('2020-01-01'), { role: 'admin' })).id;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const createUser = (createdAt: Date, data: Partial<Prisma.UserCreateInput> = {}) =>
    prisma.user.create({ data: { email: `${randomUUID()}@example.com`, passwordHash: 'x', createdAt, ...data } });

  const get = async (query = '', userId = adminId, role = 'admin') => {
    const response = await fetch(`${baseUrl}${query}`, {
      headers: { Cookie: `accessToken=${generateAccessToken({ id: userId, role })}` },
    });
    return { status: response.status, data: ((await response.json()) as Json).data };
  };

  const createPayment = (userId: string, data: Partial<Prisma.PaymentUncheckedCreateInput>) =>
    prisma.payment.create({
      data: { userId, chapaTxRef: randomUUID(), amount: '450', currency: 'ETB', ...data },
    });
  // Done, because a user can have only one open ticket.
  const createTicket = (userId: string) =>
    prisma.ticket.create({ data: { userId, templateKey: 'react-add-button', status: 'done', content: {} } });
  const createSubmission = (ticketId: string, data: Partial<Prisma.SubmissionUncheckedCreateInput> = {}) =>
    prisma.submission.create({
      data: { ticketId, attempt: 1, prNumber: 1, headSha: 'a', diff: 'd', submittedAt: at('2026-11-02'), ...data },
    });

  it('is only for admins, and checks the range', async () => {
    const user = await createUser(at('2026-11-01'));
    expect((await get('', user.id, 'user')).status).toBe(403);
    expect((await fetch(baseUrl)).status).toBe(401);
    expect((await get('?from=nope')).status).toBe(400);
    expect((await get('?from=2026-11-03&to=2026-11-01')).status).toBe(400);
  });

  it('an empty range gives zeros in the documented shape', async () => {
    const { status, data } = await get(RANGE);
    expect(status).toBe(200);
    const days = ['2026-11-01', '2026-11-02', '2026-11-03'];
    expect(data).toEqual({
      range: { from: '2026-11-01T00:00:00.000Z', to: '2026-11-03T23:59:59.999Z' },
      funnel: {
        registered: 0, verified: 0, githubConnected: 0, repoCreated: 0, firstTicket: 0, firstScore: 0, paid: 0, certified: 0,
        conversion: { verified: 0, githubConnected: 0, repoCreated: 0, firstTicket: 0, firstScore: 0, paid: 0, certified: 0 },
      },
      dailySignups: days.map((date) => ({ date, count: 0 })),
      passes: { active: 0, endingIn7Days: 0 },
      revenue: { currency: 'ETB', total: '0.00', byDay: days.map((date) => ({ date, amount: '0.00' })) },
      submissions: { byStatus: { awaiting_ci: 0, evaluating: 0, completed: 0, failed: 0 }, processingOver15Min: 0 },
      failureRates: { evaluation: 0, ci: 0, paymentVerification: 0 },
      email: { sentToday: 0, failedToday: 0, softLimit: env.EMAIL_DAILY_SOFT_LIMIT },
      ai: { byProviderDay: [] },
      generatedAt: expect.any(String),
    });
  });

  it('TC-82: counts users of the range at every stage, and signups per day', async () => {
    // User n reaches the first n stages after signing up. Stage 0 is only registered.
    const steps: ((userId: string) => Promise<unknown>)[] = [
      (id) => prisma.user.update({ where: { id }, data: { emailVerifiedAt: new Date() } }),
      (userId) =>
        prisma.gitHubConnection.create({
          data: { userId, githubUserId: '1', githubLogin: 'a', accessTokenEncrypted: 'x', scope: 'repo' },
        }),
      (userId) =>
        prisma.starterRepo.create({
          data: { userId, starterTemplate: 'react', githubRepoId: randomUUID(), fullName: 'a/b', defaultBranch: 'main' },
        }),
      (userId) => createTicket(userId),
      async (userId) => {
        const ticket = await prisma.ticket.findFirstOrThrow({ where: { userId } });
        const submission = await createSubmission(ticket.id, { attempt: 2, status: 'completed' });
        await prisma.evaluation.create({ data: {
            submissionId: submission.id, feedback: 'f', totalScore: 80,
            requirementsMetScore: 80, correctnessTestsScore: 80, codeQualityScore: 80, problemSolvingScore: 80,
          } });
      },
      (userId) => createPayment(userId, { status: 'succeeded' }),
      (userId) =>
        prisma.certificate.create({
          data: {
            userId, publicId: randomUUID().slice(0, 20), displayName: 'A', taskCount: 5, averageScore: 80,
            rubricAverages: {}, stacks: [], concepts: [], taskSummaries: [],
          },
        }),
    ];
    for (let n = 0; n <= steps.length; n += 1) {
      const user = await createUser(at(n < 3 ? '2026-11-01' : '2026-11-03'));
      for (const step of steps.slice(0, n)) await step(user.id);
    }
    // Outside the range, and a first review without a score: neither may count.
    const early = await createUser(at('2026-10-31'), { emailVerifiedAt: new Date() });
    const unscored = await createSubmission((await createTicket(early.id)).id, { status: 'completed' });
    await prisma.evaluation.create({ data: { submissionId: unscored.id, feedback: 'f' } });

    const { data } = await get(RANGE);
    expect(data.funnel).toEqual({
      registered: 8, verified: 7, githubConnected: 6, repoCreated: 5, firstTicket: 4, firstScore: 3, paid: 2, certified: 1,
      conversion: {
        verified: 0.875, githubConnected: 0.8571, repoCreated: 0.8333, firstTicket: 0.8, firstScore: 0.75, paid: 0.6667, certified: 0.5,
      },
    });
    expect(data.dailySignups.map((day: Json) => day.count)).toEqual([3, 0, 5]);
  });

  it('TC-83: revenue has only succeeded payments, on the day they were paid', async () => {
    const { id } = await createUser(at('2026-10-01'));
    await createPayment(id, { status: 'succeeded', paidAt: at('2026-11-01'), amount: '450.50' });
    await createPayment(id, { status: 'succeeded', paidAt: new Date('2026-11-03T23:59:59Z') });
    await createPayment(id, { status: 'succeeded', paidAt: at('2026-10-31') });
    for (const status of ['pending', 'under_review', 'rejected', 'expired', 'failed'] as const) {
      await createPayment((await createUser(at('2026-10-01'))).id, { status, paidAt: at('2026-11-02') });
    }
    expect((await get(RANGE)).data.revenue).toEqual({
      currency: 'ETB',
      total: '900.50',
      byDay: [
        { date: '2026-11-01', amount: '450.50' },
        { date: '2026-11-02', amount: '0.00' },
        { date: '2026-11-03', amount: '450.00' },
      ],
    });
  });

  it('passes: a user counts once, with their last pass', async () => {
    const pass = async (...days: number[]) => {
      const { id: userId } = await createUser(at('2026-10-01'));
      for (const [i, day] of days.entries()) {
        await prisma.subscription.create({
          data: { userId, status: i === 0 ? 'active' : 'canceled', currentPeriodEnd: new Date(Date.now() + day * DAY) },
        });
      }
    };
    await pass(3);
    await pass(3, 40);
    await pass(20);
    await pass(-1);
    expect((await get(RANGE)).data.passes).toEqual({ active: 3, endingIn7Days: 1 });
  });

  it('TC-84: submissions by status, stuck ones and failure rates', async () => {
    const { id } = await createUser(at('2026-10-01'));
    const submissions = [
      ['completed', true], ['completed', true], ['completed', true], ['failed', true], ['failed', false],
      ['awaiting_ci', null], ['evaluating', true], ['awaiting_ci', null],
    ] as const;
    const ids: string[] = [];
    for (const [status, ciPassed] of submissions) {
      ids.push((await createSubmission((await createTicket(id)).id, { status, ciPassed })).id);
    }
    await createSubmission((await createTicket(id)).id, { status: 'failed', ciPassed: false, submittedAt: at('2026-10-01') });
    // Index 5 and 6 are stuck. 7 is new. 0 is old but done.
    await prisma.$executeRaw`UPDATE "Submission" SET "updatedAt" = now() AT TIME ZONE 'UTC' - interval '16 minutes'
      WHERE "id" IN (${ids[0]}, ${ids[5]}, ${ids[6]})`;
    await prisma.$executeRaw`UPDATE "Submission" SET "updatedAt" = now() AT TIME ZONE 'UTC' - interval '14 minutes'
      WHERE "id" = ${ids[7]}`;
    const payment = await createPayment(id, {});
    await prisma.paymentAttempt.createMany({
      data: (['verified', 'not_found', 'amount_too_low', 'provider_unavailable'] as const).map((outcome) => ({
        paymentId: payment.id, userId: id, reference: 'FT123456', outcome, createdAt: at('2026-11-02'),
      })),
    });

    const { data } = await get(RANGE);
    expect(data.submissions).toEqual({
      byStatus: { completed: 3, failed: 2, awaiting_ci: 2, evaluating: 1 },
      processingOver15Min: 2,
    });
    // Only the check that our provider could not do counts. The user's own mistakes do not.
    expect(data.failureRates).toEqual({ evaluation: 0.25, ci: 0.1667, paymentVerification: 0.25 });
  });

  it('emails today, and AI calls by provider and day', async () => {
    const email = { type: 'other' as const, provider: 'console' };
    await prisma.emailLog.createMany({
      data: [
        { ...email, status: 'sent' }, { ...email, status: 'sent' }, { ...email, status: 'failed' },
        { ...email, status: 'sent', createdAt: new Date(Date.now() - 2 * DAY) },
      ],
    });
    const call = { purpose: 'mentor', model: 'm', latencyMs: 1, createdAt: at('2026-11-02') };
    await prisma.aiUsageLog.createMany({
      data: [
        { ...call, provider: 'groq', outcome: 'ok', inputTokens: 2_000_000_000, outputTokens: 5 },
        { ...call, provider: 'groq', outcome: 'ok', inputTokens: 2_000_000_000 },
        { ...call, provider: 'groq', outcome: 'timeout' },
        { ...call, provider: 'gemini', outcome: 'ok' },
      ],
    });
    const { data } = await get(RANGE);
    expect(data.email).toMatchObject({ sentToday: 2, failedToday: 1 });
    expect(data.ai.byProviderDay).toEqual([
      { date: '2026-11-02', provider: 'gemini', calls: 1, failures: 0, inputTokens: 0, outputTokens: 0 },
      { date: '2026-11-02', provider: 'groq', calls: 3, failures: 1, inputTokens: 4_000_000_000, outputTokens: 5 },
    ]);
  });

  it('TC-85: answers from the cache, also for requests at the same moment, and refreshes later', async () => {
    const count = vi.spyOn(prisma.emailLog, 'count');
    const [first, second] = await Promise.all([getAdminOverview(), getAdminOverview()]);
    expect(second).toEqual(first);
    expect(count).toHaveBeenCalledTimes(2); // sent and failed, once each

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + env.ADMIN_METRICS_CACHE_SECONDS * 1000 - 1000 });
    expect(await getAdminOverview()).toEqual(first);
    vi.setSystemTime(Date.now() + 1100);
    expect((await getAdminOverview()).generatedAt).not.toBe(first.generatedAt);
    await getAdminOverview({ from: at('2026-11-01') });
    expect(count).toHaveBeenCalledTimes(6);
  });

  it('TC-86: one broken metric shows an error, and the others still work', async () => {
    vi.spyOn(prisma.emailLog, 'count').mockRejectedValue(new Error('SECRET connection string'));
    vi.spyOn(prisma.submission, 'groupBy').mockImplementation(() => {
      throw new Error('SECRET connection string');
    });
    const { status, data } = await get(RANGE);
    expect(status).toBe(200);
    const failed = { error: 'This metric could not be loaded' };
    expect(data).toMatchObject({ email: failed, submissions: failed, funnel: { registered: 0 }, passes: { active: 0 } });
    expect(JSON.stringify(data)).not.toContain('SECRET');
  });

  it('TC-181: under 2 seconds (p95) with 10,000 users and 50,000 submissions', async () => {
    await prisma.$executeRaw`
      INSERT INTO "User" ("id", "email", "passwordHash", "createdAt", "updatedAt", "emailVerifiedAt")
      SELECT 'u' || n, 'u' || n || '@example.com', 'x', now() - (n % 40) * interval '1 day', now(), now()
      FROM generate_series(1, 10000) n`;
    await prisma.$executeRaw`
      INSERT INTO "Ticket" ("id", "userId", "templateKey", "status", "content", "updatedAt")
      SELECT 't' || n, 'u' || (n % 10000 + 1), 'k', 'done', '{}', now() FROM generate_series(1, 25000) n`;
    await prisma.$executeRaw`
      INSERT INTO "Submission" ("id", "ticketId", "attempt", "status", "prNumber", "headSha", "diff", "ciPassed", "submittedAt", "updatedAt")
      SELECT 's' || n || '-' || a, 't' || n, a, 'completed', 1, 'a', repeat('diff ', 400), true,
             now() - (n % 40) * interval '1 day', now()
      FROM generate_series(1, 25000) n, generate_series(1, 2) a`;
    await prisma.$executeRaw`
      INSERT INTO "Evaluation" ("id", "submissionId", "feedback", "totalScore", "requirementsMetScore",
        "correctnessTestsScore", "codeQualityScore", "problemSolvingScore")
      SELECT 'e' || "id", "id", 'f', score, score, score, score, score
      FROM (SELECT "id", CASE WHEN "attempt" = 2 THEN 80 END AS score FROM "Submission") s`;
    await prisma.$executeRaw`
      INSERT INTO "AiUsageLog" ("id", "provider", "purpose", "model", "latencyMs", "outcome", "createdAt")
      SELECT 'a' || n, 'groq', 'mentor', 'm', 1, 'ok', now() - (n % 40) * interval '1 day'
      FROM generate_series(1, 100000) n`;

    const times: number[] = [];
    for (let i = 0; i < 20; i += 1) {
      clearOverviewCache();
      const start = performance.now();
      const { data } = await get();
      times.push(performance.now() - start);
      if (i === 0) {
        expect(data.funnel.registered).toBeGreaterThan(7000);
        expect(data.funnel.firstScore).toBe(data.funnel.registered);
      }
    }
    times.sort((a, b) => a - b);
    console.info(`Overview p50 ${Math.round(times[9]!)} ms, p95 ${Math.round(times[18]!)} ms`);
    expect(times[18]).toBeLessThan(2000);
  });
});
