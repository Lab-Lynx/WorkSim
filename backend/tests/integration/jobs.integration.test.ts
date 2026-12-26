import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Prisma } from '@prisma/client';
import app from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';
import { runRetentionCleanup } from '../../src/services/cleanup.service.js';
import { emailProvider, setEmailProvider } from '../../src/services/email.service.js';
import { startOrExtendPass } from '../../src/services/subscription.service.js';
import { FakeEmailProvider } from '../helpers/index.js';
import { resetIpRateLimits } from '../helpers/rate-limits.js';

/** Both jobs through HTTP, on a real database, with a fake mailer (TC-61 to TC-65, TC-88). */
const DAY = 24 * 60 * 60 * 1000;
const SECRET = 'integration-job-secret';

describe('internal jobs', () => {
  const originalSend = emailProvider.send;
  const originalSecret = env.JOB_SECRET;
  const mailer = new FakeEmailProvider();
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    env.JOB_SECRET = SECRET;
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/internal/jobs`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    env.JOB_SECRET = originalSecret;
    emailProvider.send = originalSend;
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "PaymentAttempt", "Payment", "Subscription", "AuditLog", "EmailLog", "AiUsageLog", "User" CASCADE',
    );
    await resetIpRateLimits();
    mailer.clear();
    setEmailProvider({ send: (payload) => mailer.send(payload) });
  });

  const run = async (job: 'renewal-reminders' | 'cleanup', secret: string | null = SECRET) => {
    const response = await fetch(`${baseUrl}/${job}`, {
      method: 'POST',
      headers: secret === null ? {} : { 'x-job-secret': secret },
    });
    return { status: response.status, data: ((await response.json()) as { data: unknown }).data };
  };

  const createUser = (data: Partial<Prisma.UserCreateInput> = {}) =>
    prisma.user.create({ data: { email: `${randomUUID()}@example.com`, passwordHash: 'x', ...data } });
  const createPass = (userId: string, days: number, data: Partial<Prisma.SubscriptionUncheckedCreateInput> = {}) =>
    prisma.subscription.create({
      data: { userId, status: 'active', currentPeriodEnd: new Date(Date.now() + days * DAY), ...data },
    });
  const mark = async (id: string) =>
    (await prisma.subscription.findUniqueOrThrow({ where: { id } })).renewalReminderSentAt;

  it.each(['renewal-reminders', 'cleanup'] as const)('TC-65: %s needs the right secret', async (job) => {
    const user = await createUser();
    await createPass(user.id, 3);
    for (const secret of [null, '', 'wrong']) expect((await run(job, secret)).status).toBe(401);
    expect(mailer.sent).toEqual([]);
  });

  describe('renewal reminders (EP-56)', () => {
    it('TC-61, TC-62: sends one email, sets the mark, and a second run sends nothing', async () => {
      const user = await createUser();
      const pass = await createPass(user.id, 6.5);

      expect(await run('renewal-reminders')).toEqual({ status: 200, data: { sent: 1, skipped: 0, failed: 0 } });
      expect(mailer.sent.map((mail) => [mail.to, mail.type, mail.userId])).toEqual([
        [user.email, 'renewal_reminder', user.id],
      ]);
      expect(mailer.lastSent?.text).toContain('7 days');
      expect(await mark(pass.id)).toBeInstanceOf(Date);

      expect((await run('renewal-reminders')).data).toEqual({ sent: 0, skipped: 0, failed: 0 });
      expect(mailer.sent).toHaveLength(1);
    });

    it('two runs at the same moment send one email', async () => {
      const user = await createUser();
      await createPass(user.id, 3);
      setEmailProvider({
        send: async (payload) => {
          await new Promise((resolve) => setTimeout(resolve, 100));
          await mailer.send(payload);
        },
      });
      await Promise.all([run('renewal-reminders'), run('renewal-reminders')]);
      expect(mailer.sent).toHaveLength(1);
    });

    it('ignores a pass that ends later than 7 days or already ended', async () => {
      await createPass((await createUser()).id, 7.1);
      await createPass((await createUser()).id, -0.1);
      expect((await run('renewal-reminders')).data).toEqual({ sent: 0, skipped: 0, failed: 0 });
    });

    it('TC-63: skips a user who has a later pass, and a disabled user', async () => {
      const extended = await createUser();
      await createPass(extended.id, 3, { status: 'canceled' });
      await createPass(extended.id, 33);
      await createPass((await createUser({ disabledAt: new Date() })).id, 3);
      expect((await run('renewal-reminders')).data).toEqual({ sent: 0, skipped: 2, failed: 0 });
      expect(mailer.sent).toEqual([]);
    });

    it('extending a pass asks for a new reminder near the new end', async () => {
      const user = await createUser();
      const pass = await createPass(user.id, 3);
      await run('renewal-reminders');
      const payment = await prisma.payment.create({
        data: { userId: user.id, chapaTxRef: randomUUID(), amount: '450', currency: 'ETB' },
      });
      await prisma.$transaction((tx) => startOrExtendPass(tx, user.id, payment.id));

      expect(await mark(pass.id)).toBeNull();
      expect((await run('renewal-reminders')).data).toEqual({ sent: 0, skipped: 0, failed: 0 });
    });

    it.each([
      ['throws', async () => { throw new Error('down'); }],
      ['reports that it did not deliver', async () => ({ delivered: false })],
    ])('TC-64: when the provider %s, the others still get theirs and the next run tries again', async (_name, fail) => {
      const unlucky = await createUser();
      const lucky = await createUser();
      const pass = await createPass(unlucky.id, 2);
      await createPass(lucky.id, 3);
      setEmailProvider({ send: (payload) => (payload.to === unlucky.email ? fail() : mailer.send(payload)) });

      expect(await run('renewal-reminders')).toEqual({ status: 200, data: { sent: 1, skipped: 0, failed: 1 } });
      expect(await mark(pass.id)).toBeNull();

      setEmailProvider({ send: (payload) => mailer.send(payload) });
      expect((await run('renewal-reminders')).data).toEqual({ sent: 1, skipped: 0, failed: 0 });
      expect(mailer.sent.map((mail) => mail.to)).toEqual([lucky.email, unlucky.email]);
    });
  });

  describe('cleanup (EP-58)', () => {
    const ago = (days: number) => new Date(Date.now() - days * DAY);

    it('TC-88: deletes rows past retention, keeps newer ones, and is safe to run twice', async () => {
      const user = await createUser();
      const manual = (status: 'pending' | 'under_review', expiresAt: Date) =>
        createUser().then(({ id }) =>
          prisma.payment.create({
            data: {
              userId: id,
              provider: 'manual_cbe',
              intentCode: `T-${randomUUID().slice(0, 8)}`,
              expiresAt,
              status,
              amount: '450',
              currency: 'ETB',
            },
          }),
        );
      const old = await manual('pending', ago(1));
      const open = await manual('pending', ago(-1));
      const inReview = await manual('under_review', ago(1));
      const chapa = await prisma.payment.create({
        data: { userId: user.id, chapaTxRef: randomUUID(), amount: '450', currency: 'ETB', createdAt: ago(9) },
      });

      const attempt = { paymentId: old.id, userId: user.id, reference: 'FT123456', outcome: 'not_found' as const };
      await prisma.paymentAttempt.createMany({ data: [370, 360].map((d) => ({ ...attempt, createdAt: ago(d) })) });
      const email = { type: 'other' as const, provider: 'console', status: 'sent' };
      await prisma.emailLog.createMany({ data: [91, 89].map((d) => ({ ...email, createdAt: ago(d) })) });
      const usage = { provider: 'groq', purpose: 'mentor', model: 'm', latencyMs: 1, outcome: 'ok' };
      await prisma.aiUsageLog.createMany({ data: [181, 179].map((d) => ({ ...usage, createdAt: ago(d) })) });
      const contact = { firstName: 'A', lastName: 'B', email: 'a@example.com', topic: 'bug', message: 'm' };
      await prisma.contactMessage.createMany({ data: [370, 360].map((d) => ({ ...contact, createdAt: ago(d) })) });
      await prisma.auditLog.create({
        data: { action: 'user.disable', targetType: 'user', targetId: user.id, createdAt: ago(4000) },
      });
      for (const [d, revokedAt] of [[8, null], [6, null], [-1, ago(30)]] as const) {
        const token = { userId: user.id, expiresAt: ago(d) };
        await prisma.refreshToken.create({ data: { ...token, tokenHash: randomUUID(), revokedAt } });
        await prisma.emailVerificationToken.create({ data: { ...token, tokenHash: randomUUID() } });
        await prisma.passwordResetToken.create({ data: { ...token, tokenHash: randomUUID() } });
        await prisma.gitHubOAuthState.create({ data: { ...token, stateHash: randomUUID() } });
      }

      expect(await run('cleanup')).toEqual({
        status: 200,
        data: { deleted: { paymentAttempts: 1, emailLogs: 1, aiUsageLogs: 1, contactMessages: 1, tokens: 4 } },
      });

      const statusOf = async (id: string) => (await prisma.payment.findUniqueOrThrow({ where: { id } })).status;
      expect(await Promise.all([old, open, inReview, chapa].map((row) => statusOf(row.id)))).toEqual([
        'expired',
        'pending',
        'under_review',
        'pending',
      ]);
      expect(await prisma.auditLog.count()).toBe(1);
      expect(await prisma.refreshToken.count()).toBe(2);

      expect((await run('cleanup')).data).toEqual({
        deleted: { paymentAttempts: 0, emailLogs: 0, aiUsageLogs: 0, contactMessages: 0, tokens: 0 },
      });
    });

    it('keeps payment attempts for 12 months, also in a leap year', async () => {
      const user = await createUser();
      const payment = await prisma.payment.create({
        data: { userId: user.id, chapaTxRef: randomUUID(), amount: '450', currency: 'ETB' },
      });
      await prisma.paymentAttempt.createMany({
        data: ['2027-03-02T00:00:00Z', '2027-02-27T00:00:00Z'].map((createdAt) => ({
          paymentId: payment.id,
          userId: user.id,
          reference: 'FT123456',
          outcome: 'not_found' as const,
          createdAt,
        })),
      });
      const { deleted } = await runRetentionCleanup(new Date('2028-03-01T00:00:00Z'));
      expect(deleted.paymentAttempts).toBe(1);
    });
  });
});
