import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { TicketStatus, User } from '@prisma/client';
import app from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';
import { getEligibility, revokeCertificate } from '../../src/services/certificate.service.js';
import { generateAccessToken } from '../../src/utils/jwt.js';
import { resetIpRateLimits } from '../helpers/rate-limits.js';

/**
 * Certificates from the first task to the public page, on a real database (Doc 17 §17.8, TC-125 to
 * TC-142, and TC-162, TC-165, TC-169). TC-128 (rounding) is a unit test. The revoke route belongs to
 * the admin area, so here the service is called.
 */
const DISCLAIMER =
  'WorkSim certificates record completed practice work, scored by an AI evaluator against a fixed rubric. They are not a professional qualification and are not verified by any employer.';

interface TaskOptions {
  /** Null: attempt 2 has an evaluation without scores. 'none': there is no attempt 2. */
  score?: string | null | 'none';
  /** requirementsMet, correctnessTests, codeQuality, problemSolving */
  rubric?: [number, number, number, number];
  status?: TicketStatus;
  templateKey?: string;
  title?: string;
  tier?: 1 | 2 | 3;
  concepts?: string[];
}

type Data = Record<string, unknown> & {
  certificate: (Record<string, unknown> & { publicId: string; url: string }) | null;
};

describe('certificates', () => {
  let server: http.Server;
  let baseUrl: string;
  let clock: number;

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe('TRUNCATE TABLE "AuditLog", "User" CASCADE');
    await resetIpRateLimits();
    clock = Date.parse('2026-11-01T08:00:00Z');
  });

  const createUser = (data: Partial<User> = {}) =>
    prisma.user.create({
      data: {
        email: `${randomUUID()}@example.com`,
        passwordHash: 'x',
        emailVerifiedAt: new Date(),
        ...data,
      },
    });

  /** A ticket with two attempts, each one minute later than the last ticket. */
  const createTask = async (userId: string, options: TaskOptions = {}) => {
    const {
      score = '80',
      rubric = [80, 80, 80, 80],
      status = 'done',
      title = 'Task',
      tier,
      concepts,
    } = options;
    const at = new Date((clock += 60_000));
    const submission = {
      status: 'completed' as const,
      prNumber: 7,
      headSha: 'abc',
      diff: 'secret-diff',
    };
    const [requirementsMetScore, correctnessTestsScore, codeQualityScore, problemSolvingScore] =
      rubric;
    return prisma.ticket.create({
      data: {
        userId,
        status,
        templateKey: options.templateKey ?? 'react-add-button',
        content: { title, ...(tier ? { tier } : {}), ...(concepts ? { concepts } : {}) },
        completedAt: status === 'done' ? at : null,
        abandonedAt: status === 'abandoned' ? at : null,
        submissions: {
          create: [
            { ...submission, attempt: 1, evaluation: { create: { feedback: 'First review' } } },
            ...(score === 'none'
              ? []
              : [
                  {
                    ...submission,
                    attempt: 2,
                    evaluation: {
                      create:
                        score === null
                          ? { feedback: 'No scores' }
                          : {
                              feedback: 'Final review',
                              totalScore: score,
                              requirementsMetScore,
                              correctnessTestsScore,
                              codeQualityScore,
                              problemSolvingScore,
                            },
                    },
                  },
                ]),
          ],
        },
      },
      include: { submissions: true },
    });
  };
  // Distinct unique tasks, spread 2 Tier-1, 3 Tier-2, then Tier-3, so unique-counting and the tier
  // floor (>=2 T1, >=3 T2, >=3 T3) are met the way the certificate now requires.
  const tierForIndex = (i: number): 1 | 2 | 3 => (i < 2 ? 1 : i < 5 ? 2 : 3);
  const createTasks = async (userId: string, scores: string[]) => {
    for (let i = 0; i < scores.length; i++)
      await createTask(userId, {
        score: scores[i]!,
        templateKey: `spread-${i}`,
        tier: tierForIndex(i),
      });
  };
  const createEligibleUser = async (data: Partial<User> = {}) => {
    const user = await createUser(data);
    await createTasks(user.id, Array<string>(10).fill('80'));
    return user;
  };

  const api = async (user: User | null, method: 'GET' | 'POST', path: string, body?: unknown) => {
    const response = await fetch(baseUrl + path, {
      method,
      headers: {
        ...(user
          ? { Cookie: `accessToken=${generateAccessToken({ id: user.id, role: user.role })}` }
          : {}),
        Origin: env.CLIENT_URL,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await response.json()) as { message: string; code?: string; data: Data };
    return { status: response.status, headers: response.headers, json };
  };
  const progress = async (user: User) =>
    (await api(user, 'GET', '/certificates/eligibility')).json.data;
  const claim = (user: User, displayName: unknown = 'Abebe Bikila') =>
    api(user, 'POST', '/certificates', { displayName });
  const publicPage = (publicId: string) => api(null, 'GET', `/public/certificates/${publicId}`);
  const storedFor = (userId: string) => prisma.certificate.findUniqueOrThrow({ where: { userId } });

  describe('eligibility (EP-51)', () => {
    it('a new user sees what is needed', async () => {
      const { status, json } = await api(await createUser(), 'GET', '/certificates/eligibility');
      expect(status).toBe(200);
      expect(json.data).toEqual({
        eligible: false,
        tasksDone: 0,
        tasksRequired: 10,
        average: '0.00',
        averageRequired: '70.00',
        missing: [
          'You need 10 more unique tasks.',
          'You need 2 more Tier-1 tasks.',
          'You need 3 more Tier-2 tasks.',
          'You need 3 more Tier-3 tasks.',
        ],
        certificate: null,
      });
    });

    it('TC-125: four high tasks still miss the unique and tier floor', async () => {
      const user = await createUser();
      await createTasks(user.id, ['100', '100', '100', '100']);
      expect(await progress(user)).toMatchObject({
        eligible: false,
        tasksDone: 4,
        average: '100.00',
        missing: [
          'You need 6 more unique tasks.',
          'You need 1 more Tier-2 tasks.',
          'You need 3 more Tier-3 tasks.',
        ],
      });
    });

    it('TC-126: ten tasks just under 70% are not enough', async () => {
      const user = await createUser();
      await createTasks(user.id, [...Array<string>(9).fill('70'), '69.90']);
      expect(await progress(user)).toMatchObject({
        eligible: false,
        tasksDone: 10,
        average: '69.99',
        missing: ['Your average is 69.99%. You need 70%. Complete another task to raise it.'],
      });
    });

    it('TC-127: ten tasks at exactly 70% across the tier floor are enough', async () => {
      const user = await createUser();
      await createTasks(user.id, ['50', '60', '70', '80', '90', '70', '70', '70', '70', '70']);
      expect(await progress(user)).toMatchObject({
        eligible: true,
        tasksDone: 10,
        average: '70.00',
        missing: [],
      });
    });

    it('TC-129: abandoned and open tickets do not count, whatever their score', async () => {
      const user = await createEligibleUser();
      await createTask(user.id, { status: 'abandoned', score: '0' });
      await createTask(user.id, { status: 'abandoned', score: '0' });
      await createTask(user.id, { status: 'resubmitted', score: '0' });
      expect(await progress(user)).toMatchObject({
        eligible: true,
        tasksDone: 10,
        average: '80.00',
      });
    });

    it('TC-130: a better re-attempt of a template replaces its score and still counts once', async () => {
      const user = await createUser();
      await createTask(user.id, { templateKey: 'spread-0', tier: 1, score: '40' });
      expect(await progress(user)).toMatchObject({ tasksDone: 1, average: '40.00' });
      // The same template, scored higher: the best score wins and the task is not double-counted.
      await createTask(user.id, { templateKey: 'spread-0', tier: 1, score: '90' });
      expect(await progress(user)).toMatchObject({ tasksDone: 1, average: '90.00' });
    });

    it('TC-131: a done ticket without a final evaluation or without scores is not counted', async () => {
      const user = await createUser();
      await createTasks(user.id, ['90', '90', '90', '90']);
      await createTask(user.id, { score: 'none' });
      await createTask(user.id, { score: null });
      expect(await progress(user)).toMatchObject({
        eligible: false,
        tasksDone: 4,
        average: '90.00',
      });
    });

    it('TC-132: a disabled user is not eligible and cannot use the endpoints', async () => {
      const user = await createEligibleUser({ disabledAt: new Date() });
      expect(await getEligibility(prisma, user.id)).toMatchObject({
        eligible: false,
        missing: ['Your account is disabled.'],
      });
      const refused = await claim(user);
      expect([refused.status, refused.json.code]).toEqual([403, 'ACCOUNT_DISABLED']);
      expect(await prisma.certificate.count()).toBe(0);
    });

    it('TC-133: an unverified user sees why, and cannot claim', async () => {
      const user = await createEligibleUser({ emailVerifiedAt: null });
      expect(await progress(user)).toMatchObject({
        eligible: false,
        missing: ['Verify your email address.'],
      });
      const refused = await claim(user);
      expect([refused.status, refused.json.code]).toEqual([403, 'EMAIL_NOT_VERIFIED']);
      expect(await prisma.certificate.count()).toBe(0);
    });

    it('does not count the tasks of another user', async () => {
      await createEligibleUser();
      expect(await progress(await createUser())).toMatchObject({ tasksDone: 0 });
    });
  });

  describe('claim (EP-52) and my certificate (EP-53)', () => {
    it('TC-134: saves the snapshot and shows it to the owner and to the public', async () => {
      const user = await createUser();
      await createTask(user.id, {
        title: 'Shared cart',
        templateKey: 'react-shared-cart-state',
        tier: 3,
        concepts: ['react.state-management', 'testing'],
        score: '71.25',
        rubric: [70, 80, 60, 75],
      });
      await createTask(user.id, {
        title: 'Transfer',
        templateKey: 'node-wallet-transaction',
        tier: 3,
        concepts: ['node.transactions'],
        score: '80',
        rubric: [80, 80, 80, 80],
      });
      await createTask(user.id, {
        title: 'Atomic transfer',
        templateKey: 'django-atomic-transfer',
        tier: 3,
        concepts: ['django.transactions'],
        score: '90',
        rubric: [90, 90, 90, 90],
      });
      await createTask(user.id, {
        title: 'Search',
        templateKey: 'react-search-list',
        tier: 2,
        score: '65.5',
        rubric: [65, 65, 65, 65],
      });
      // Tickets older than the concept catalog have no tier and no concepts.
      await createTask(user.id, {
        title: 'Old route',
        templateKey: 'node-add-route',
        score: '61',
        rubric: [61, 61, 61, 61],
      });
      await createTask(user.id, {
        title: 'Retired',
        templateKey: 'template-that-no-longer-exists',
        score: '60',
        rubric: [60, 60, 60, 61],
      });
      // Four filler tasks (score 80, default rubric) bring the user to the 10-task tier floor.
      await createTask(user.id, { title: 'Fill A', templateKey: 'fill-t1', tier: 1, score: '80' });
      await createTask(user.id, { title: 'Fill B', templateKey: 'fill-t2a', tier: 2, score: '80' });
      await createTask(user.id, { title: 'Fill C', templateKey: 'fill-t2b', tier: 2, score: '80' });
      await createTask(user.id, { title: 'Fill D', templateKey: 'fill-t3', tier: 3, score: '80' });

      const { status, json } = await claim(user, '  Abebe Bikila ');

      expect(status).toBe(201);
      const stored = await storedFor(user.id);
      const url = `${env.CLIENT_URL}/verify/${stored.publicId}`;
      expect(json.data).toEqual({
        certificate: {
          publicId: stored.publicId,
          displayName: 'Abebe Bikila',
          issuedAt: stored.issuedAt.toISOString(),
          url,
        },
      });
      expect(Math.abs(stored.issuedAt.getTime() - Date.now())).toBeLessThan(60_000);
      expect(stored.policyVersion).toBe(1);

      const view = {
        status: 'valid',
        displayName: 'Abebe Bikila',
        issuedAt: stored.issuedAt.toISOString(),
        revokedAt: null,
        taskCount: 10,
        averageScore: '74.78',
        rubricAverages: {
          requirementsMet: 74.6,
          correctnessTests: 75.6,
          codeQuality: 73.6,
          problemSolving: 75.2,
        },
        stacks: ['react', 'node-express', 'django'],
        concepts: ['state management', 'testing', 'transactions'],
        // A retired template keeps a null tier; 'Old route' recovers Tier 1 from the catalog.
        tasks: expect.arrayContaining([
          { title: 'Shared cart', tier: 3, score: 71.25 },
          { title: 'Transfer', tier: 3, score: 80 },
          { title: 'Atomic transfer', tier: 3, score: 90 },
          { title: 'Search', tier: 2, score: 65.5 },
          { title: 'Old route', tier: 1, score: 61 },
          { title: 'Retired', tier: null, score: 60 },
        ]),
        disclaimer: DISCLAIMER,
      };
      expect((await publicPage(stored.publicId)).json.data).toEqual(view);
      expect((await api(user, 'GET', '/certificates/me')).json.data).toEqual({
        certificate: { ...view, url },
      });
      expect((await progress(user)).certificate).toEqual({
        publicId: stored.publicId,
        status: 'valid',
      });
    });

    it('answers null while there is no certificate', async () => {
      expect((await api(await createUser(), 'GET', '/certificates/me')).json.data).toEqual({
        certificate: null,
      });
    });

    it('TC-135: refuses a name that is too short, too long or on two lines', async () => {
      const user = await createEligibleUser();
      for (const name of ['A', ' A ', 'A'.repeat(81), 'Abebe\nBikila', 7, null]) {
        expect((await claim(user, name)).status).toBe(400);
      }
      expect(await prisma.certificate.count()).toBe(0);
      expect((await claim(user, 'A'.repeat(80))).status).toBe(201);
    });

    it('TC-136: a second claim gives 409 and changes nothing', async () => {
      const user = await createEligibleUser();
      await claim(user, 'First Name');
      const again = await claim(user, 'Second Name');
      expect([again.status, again.json.code]).toEqual([409, 'ALREADY_CERTIFIED']);
      expect((await storedFor(user.id)).displayName).toBe('First Name');
    });

    it('TC-136: two claims at the same moment give one 201 and one 409', async () => {
      const user = await createEligibleUser();
      // Hold the user row until both claims are waiting inside their transaction, so they overlap.
      const claims = await prisma
        .$transaction(
          async (tx) => {
            await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${user.id} FOR UPDATE`;
            const started = [claim(user, 'First Name'), claim(user, 'Second Name')];
            await expect
              .poll(
                async () => {
                  const [row] = await prisma.$queryRaw<{ waiting: number }[]>`
                  SELECT count(*)::int AS "waiting" FROM pg_stat_activity
                  WHERE datname = current_database() AND wait_event_type = 'Lock'`;
                  return row!.waiting;
                },
                { timeout: 10_000 },
              )
              .toBe(2);
            return started;
          },
          { timeout: 20_000 },
        )
        .then((started) => Promise.all(started));

      const won = claims.find((answer) => answer.status === 201)!;
      const lost = claims.find((answer) => answer.status !== 201)!;
      expect([lost.status, lost.json.code]).toEqual([409, 'ALREADY_CERTIFIED']);
      expect(await prisma.certificate.count({ where: { userId: user.id } })).toBe(1);
      expect((await storedFor(user.id)).publicId).toBe(won.json.data.certificate!.publicId);
    });

    it('TC-137: tickets finished after the claim do not change the certificate', async () => {
      const user = await createEligibleUser();
      await claim(user);
      const before = (await api(user, 'GET', '/certificates/me')).json.data;
      await createTask(user.id, {
        score: '10',
        templateKey: 'node-add-route',
        concepts: ['node.routing'],
      });
      expect((await progress(user)).tasksDone).toBe(11);
      expect((await api(user, 'GET', '/certificates/me')).json.data).toEqual(before);
    });

    it('TC-138: a claim after eligibility was lost gives 409 and says why', async () => {
      const user = await createEligibleUser();
      expect((await progress(user)).eligible).toBe(true);
      const task = await prisma.ticket.findFirstOrThrow({ where: { userId: user.id } });
      await prisma.ticket.update({ where: { id: task.id }, data: { status: 'abandoned' } });

      const refused = await claim(user);
      expect([refused.status, refused.json.code]).toEqual([409, 'NOT_ELIGIBLE']);
      expect(refused.json.message).toContain('1 more unique task');
      expect(await prisma.certificate.count()).toBe(0);
    });

    it('TC-139: the public ID has 128 bits, is safe in a URL and is new for each certificate', async () => {
      const first = await createEligibleUser();
      const second = await createEligibleUser();
      const ids: string[] = [];
      for (const user of [first, second])
        ids.push((await claim(user)).json.data.certificate!.publicId);
      for (const id of ids) {
        expect(id).toMatch(/^[A-Za-z0-9_-]{22}$/);
        expect(Buffer.from(id, 'base64url')).toHaveLength(16);
      }
      expect(ids[0]).not.toBe(ids[1]);
    });

    it('TC-165: ignores the owner, status and score sent by the client', async () => {
      const user = await createEligibleUser();
      const other = await createEligibleUser();
      const { status } = await api(user, 'POST', '/certificates', {
        displayName: 'Abebe',
        userId: other.id,
        role: 'admin',
        status: 'revoked',
        averageScore: '100.00',
        publicId: 'chosen-by-client',
        revokedAt: new Date().toISOString(),
      });
      expect(status).toBe(201);
      expect(await prisma.certificate.count({ where: { userId: other.id } })).toBe(0);
      const stored = await storedFor(user.id);
      expect(stored.averageScore.toFixed(2)).toBe('80.00');
      expect(stored.publicId).not.toBe('chosen-by-client');
      expect(stored.revokedAt).toBeNull();
      expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).role).toBe('user');
    });

    it('TC-162: a user never sees the certificate of another user as their own', async () => {
      const owner = await createEligibleUser();
      await claim(owner);
      const other = await createUser();
      expect((await api(other, 'GET', '/certificates/me')).json.data).toEqual({
        certificate: null,
      });
      expect((await progress(other)).certificate).toBeNull();
    });

    it('needs a login', async () => {
      expect((await api(null, 'GET', '/certificates/eligibility')).status).toBe(401);
      expect((await api(null, 'GET', '/certificates/me')).status).toBe(401);
      expect((await api(null, 'POST', '/certificates', { displayName: 'Abebe' })).status).toBe(401);
    });
  });

  describe('public page (EP-54)', () => {
    const expectPrivate = (headers: Headers) => {
      expect(headers.get('cache-control')).toBe('no-store');
      expect(headers.get('x-robots-tag')).toBe('noindex');
    };

    it('TC-140: valid, then revoked with the date; an unknown ID gives 404', async () => {
      const user = await createEligibleUser();
      await claim(user);
      const { id, publicId } = await storedFor(user.id);
      const valid = await publicPage(publicId);
      expect(valid.status).toBe(200);
      expect(valid.json.data).toMatchObject({ status: 'valid', revokedAt: null });

      await revokeCertificate('admin-1', id, 'Copied work');
      const revoked = await publicPage(publicId);
      expect(revoked.status).toBe(200);
      const { revokedAt } = await storedFor(user.id);
      expect(revoked.json.data).toEqual({
        ...valid.json.data,
        status: 'revoked',
        revokedAt: revokedAt!.toISOString(),
      });

      // A link that was cut off is an unknown ID too.
      expect((await publicPage(publicId.slice(0, -1))).status).toBe(404);
    });

    it('TC-141, TC-169: no private value in any state, for a visitor or in an error', async () => {
      const user = await createEligibleUser({ email: 'private@example.com', name: 'Private Name' });
      await prisma.gitHubConnection.create({
        data: {
          userId: user.id,
          githubUserId: '1',
          githubLogin: 'private-login',
          accessTokenEncrypted: 'private-token',
          scope: 'repo',
        },
      });
      await prisma.starterRepo.create({
        data: {
          userId: user.id,
          starterTemplate: 'react',
          githubRepoId: '1',
          fullName: 'private-login/private-repo',
          defaultBranch: 'main',
        },
      });
      await claim(user);
      const { id, publicId } = await storedFor(user.id);

      const valid = await publicPage(publicId);
      await revokeCertificate('private-admin', id, 'private-reason');
      const revoked = await publicPage(publicId);
      const unknown = await publicPage('AAAAAAAAAAAAAAAAAAAAAA');

      expect([valid.status, revoked.status, unknown.status]).toEqual([200, 200, 404]);
      for (const { json } of [valid, revoked, unknown]) {
        const text = JSON.stringify(json);
        for (const secret of [
          user.id,
          id,
          'private',
          'Private Name',
          '@example.com',
          'github',
          'secret-diff',
        ]) {
          expect(text).not.toContain(secret);
        }
      }
    });

    it('TC-142: every answer is not stored and not indexed, and request 61 in a minute gives 429', async () => {
      const user = await createEligibleUser();
      await claim(user);
      const { publicId } = await storedFor(user.id);
      await resetIpRateLimits();

      const answers = [
        await publicPage(publicId),
        await publicPage('AAAAAAAAAAAAAAAAAAAAAA'),
        await publicPage('not%00valid'),
      ];
      expect(answers.map((answer) => answer.status)).toEqual([200, 404, 400]);
      for (let request = 4; request <= 60; request += 1) {
        expect((await publicPage(publicId)).status).toBe(200);
      }
      const limited = await publicPage(publicId);
      expect(limited.status).toBe(429);
      for (const { headers } of [...answers, limited]) expectPrivate(headers);
    });
  });

  describe('revoke (EP-49, service)', () => {
    const certify = async () => {
      const user = await createEligibleUser();
      await claim(user);
      return { user, certificate: await storedFor(user.id) };
    };

    it('TC-81: saves the date, the reason and one audit row', async () => {
      const { certificate } = await certify();
      const revoked = await revokeCertificate('admin-1', certificate.id, 'Copied work');

      expect(revoked.revokedReason).toBe('Copied work');
      expect(Math.abs(revoked.revokedAt!.getTime() - Date.now())).toBeLessThan(60_000);
      expect(await prisma.auditLog.findMany()).toEqual([
        expect.objectContaining({
          actorId: 'admin-1',
          action: 'certificate.revoke',
          targetType: 'certificate',
          targetId: certificate.id,
          note: 'Copied work',
        }),
      ]);
    });

    it('a revoked user keeps the one certificate and cannot claim a new one', async () => {
      const { user, certificate } = await certify();
      await revokeCertificate('admin-1', certificate.id, 'Copied work');
      expect((await progress(user)).certificate).toEqual({
        publicId: certificate.publicId,
        status: 'revoked',
      });
      const again = await claim(user);
      expect([again.status, again.json.code]).toEqual([409, 'ALREADY_CERTIFIED']);
    });

    it('of two admins at the same moment only one wins, with one audit row', async () => {
      const { user, certificate } = await certify();
      const results = await Promise.allSettled([
        revokeCertificate('admin-1', certificate.id, 'Reason one'),
        revokeCertificate('admin-2', certificate.id, 'Reason two'),
      ]);
      const lost = results.filter((result) => result.status === 'rejected');
      expect(lost).toHaveLength(1);
      expect(lost[0]!.reason).toMatchObject({ statusCode: 409, code: 'ALREADY_DECIDED' });
      const audit = await prisma.auditLog.findMany();
      expect(audit).toHaveLength(1);
      expect((await storedFor(user.id)).revokedReason).toBe(audit[0]!.note);
    });

    it('gives 404 for an unknown certificate and saves no audit row', async () => {
      await expect(revokeCertificate('admin-1', randomUUID(), 'Copied work')).rejects.toMatchObject(
        { statusCode: 404 },
      );
      expect(await prisma.auditLog.count()).toBe(0);
    });

    it('does not revoke when the audit row cannot be saved', async () => {
      const { user, certificate } = await certify();
      // PostgreSQL refuses this character, so only the insert of the audit row fails.
      await expect(
        revokeCertificate('admin\u0000', certificate.id, 'Copied work'),
      ).rejects.toThrow();
      expect((await storedFor(user.id)).revokedAt).toBeNull();
    });
  });
});
