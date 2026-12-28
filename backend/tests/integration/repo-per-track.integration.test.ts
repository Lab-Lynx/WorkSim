import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaClient, StarterTemplate, TicketStatus } from '@prisma/client';
import type { TicketTemplate } from '../../src/types/domain.js';
import { encryptGitHubToken } from '../../src/lib/crypto/github-token.js';
import { resetIpRateLimits } from '../helpers/rate-limits.js';

/** One repository for each track. Only the calls to GitHub and Gemini are fakes. */

const github = {
  createBranch: vi.fn(),
  createStarterRepository: vi.fn(),
  getPullRequestAndDiff: vi.fn(),
  getPullRequestEvidence: vi.fn(),
  getCommitCiState: vi.fn(),
};
const applyCiResult = vi.fn();

vi.mock('../../src/integrations/github.js', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createBranch: (...args: unknown[]) => github.createBranch(...args),
  createStarterRepository: (...args: unknown[]) => github.createStarterRepository(...args),
  getPullRequestAndDiff: (...args: unknown[]) => github.getPullRequestAndDiff(...args),
  getPullRequestEvidence: (...args: unknown[]) => github.getPullRequestEvidence(...args),
  getCommitCiState: (...args: unknown[]) => github.getCommitCiState(...args),
}));
vi.mock('../../src/integrations/gemini.js', () => ({
  generateTicketWording: async (template: TicketTemplate) => ({
    title: template.key,
    scenario: 's',
    category: template.category,
    difficulty: template.difficulty,
    touchedFiles: [...template.touchedFiles],
    acceptanceCriteria: ['a'],
    testChecklist: ['b'],
  }),
}));
vi.mock('../../src/services/submission-pipeline.js', () => ({
  applyCiResult: (...args: unknown[]) => applyCiResult(...args),
  startSubmissionPipeline: vi.fn(),
}));

const describeDb = process.env.DATABASE_URL ? describe : describe.skip;

describeDb('one repository for each track', () => {
  let prisma: PrismaClient;
  let server: http.Server;
  let baseUrl: string;
  let tokenFor: (payload: { id: string; role: string }) => string;
  let processGitHubWebhook: typeof import('../../src/services/webhook.service.js').processGitHubWebhook;

  beforeAll(async () => {
    const { default: app } = await import('../../src/app.js');
    ({ prisma } = await import('../../src/config/db.js'));
    ({ generateAccessToken: tokenFor } = await import('../../src/utils/jwt.js'));
    ({ processGitHubWebhook } = await import('../../src/services/webhook.service.js'));
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    await resetIpRateLimits();
    github.createBranch.mockResolvedValue(undefined);
    github.createStarterRepository.mockImplementation(async (input: { repoName: string }) => ({
      githubRepoId: randomUUID(),
      fullName: `ada/${input.repoName}`,
      defaultBranch: 'main',
    }));
    github.getPullRequestAndDiff.mockResolvedValue({
      prNumber: 7, prUrl: 'x', headSha: 'cafe123', diff: 'diff',
    });
    github.getPullRequestEvidence.mockResolvedValue({ title: 't', description: 'd', commits: [] });
    github.getCommitCiState.mockResolvedValue({ state: 'none' });
  });

  const createUser = async (...tracks: StarterTemplate[]) => {
    const user = await prisma.user.create({
      data: {
        email: `${randomUUID()}@example.com`,
        passwordHash: 'x',
        name: 'Ada',
        emailVerifiedAt: new Date(),
        githubConnection: {
          create: {
            githubUserId: randomUUID(),
            githubLogin: 'ada',
            accessTokenEncrypted: encryptGitHubToken('token'),
            scope: 'repo',
          },
        },
      },
    });
    for (const [i, starterTemplate] of tracks.entries()) {
      await prisma.starterRepo.create({
        data: {
          userId: user.id,
          starterTemplate,
          githubRepoId: randomUUID(),
          fullName: `${user.id}/${starterTemplate}`,
          defaultBranch: 'main',
          createdAt: new Date(Date.now() - 10_000 + i),
        },
      });
    }
    return user;
  };

  const api = async (userId: string, method: string, path: string, body?: unknown) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Cookie: `accessToken=${tokenFor({ id: userId, role: 'user' })}`,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json()) as { message: string; data: any };
    return { status: res.status, message: json.message, data: json.data };
  };

  const finish = (id: string, status: TicketStatus = 'done') =>
    prisma.ticket.update({ where: { id }, data: { status, completedAt: new Date() } });

  it('creates a second repository for another track, and refuses a second one for the same track', async () => {
    const user = await createUser();
    const create = (starterTemplate: string) => api(user.id, 'POST', '/github/repo', { starterTemplate });

    expect((await create('react')).status).toBe(201);
    expect((await create('django')).status).toBe(201);
    expect(await create('react')).toMatchObject({
      status: 409,
      message: 'You already have a repository for this track',
    });

    const { data } = await api(user.id, 'GET', '/github/connection');
    expect(data.repo.fullName).toBe('ada/work-simulator');
    expect(data.repos.map((r: { fullName: string }) => r.fullName)).toEqual([
      'ada/work-simulator',
      'ada/work-simulator-django',
    ]);
  });

  it('two requests for the same track at the same moment make one repository', async () => {
    const user = await createUser();
    const create = (repoName: string) =>
      api(user.id, 'POST', '/github/repo', { starterTemplate: 'react', repoName });

    const results = await Promise.all([create('one'), create('two')]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(github.createStarterRepository).toHaveBeenCalledTimes(1);
    expect(await prisma.starterRepo.count({ where: { userId: user.id } })).toBe(1);
  });

  it('two requests for different tracks at the same moment both work', async () => {
    const user = await createUser();
    const results = await Promise.all(
      ['react', 'django'].map((starterTemplate) =>
        api(user.id, 'POST', '/github/repo', { starterTemplate, repoName: `r-${starterTemplate}` }),
      ),
    );
    expect(results.map((r) => r.status)).toEqual([201, 201]);
  });

  it('gives a ticket of the chosen track, and makes the branch in that repository', async () => {
    const user = await createUser('react', 'django');

    const { status, data } = await api(user.id, 'POST', '/tickets', { starterTemplate: 'django' });

    expect(status).toBe(201);
    expect(data.ticket.repo.fullName).toBe(`${user.id}/django`);
    const saved = await prisma.ticket.findUniqueOrThrow({ where: { id: data.ticket.id } });
    expect(saved.templateKey).toMatch(/^django-/);
    expect(github.createBranch).toHaveBeenCalledWith(
      expect.objectContaining({ owner: user.id, repo: 'django' }),
    );

    const current = await api(user.id, 'GET', '/tickets/current');
    expect(current.data.ticket.repo.fullName).toBe(`${user.id}/django`);
  });

  it('works without a body as before, and then stays on the last track', async () => {
    const user = await createUser('react', 'django');

    const first = await api(user.id, 'POST', '/tickets');
    expect(first.data.ticket.repo.fullName).toBe(`${user.id}/react`);
    await finish(first.data.ticket.id);

    const second = await api(user.id, 'POST', '/tickets', { starterTemplate: 'django' });
    await finish(second.data.ticket.id);

    const third = await api(user.id, 'POST', '/tickets', {});
    expect(third.data.ticket.repo.fullName).toBe(`${user.id}/django`);
  });

  it('refuses an unknown track and a track without a repository', async () => {
    const user = await createUser('react');
    expect((await api(user.id, 'POST', '/tickets', { starterTemplate: 'rails' })).status).toBe(400);
    expect(await api(user.id, 'POST', '/tickets', { starterTemplate: 'django' })).toMatchObject({
      status: 409,
      message: 'Create a repository for this track first',
    });
  });

  it('allows one active ticket over all tracks, also at the same moment', async () => {
    const user = await createUser('react', 'django');
    const results = await Promise.all(
      ['react', 'django'].map((starterTemplate) =>
        api(user.id, 'POST', '/tickets', { starterTemplate }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('counts the 3 free tickets over all tracks', async () => {
    const user = await createUser('react', 'django');
    const old = new Date(Date.now() - 5 * 86_400_000);
    const repos = await prisma.starterRepo.findMany({ where: { userId: user.id } });
    for (const repo of [repos[0]!, repos[1]!, repos[0]!]) {
      await prisma.ticket.create({
        data: {
          userId: user.id, starterRepoId: repo.id, templateKey: 'x', status: 'done',
          content: {}, createdAt: old, completedAt: old,
        },
      });
    }
    expect((await api(user.id, 'POST', '/tickets', { starterTemplate: 'django' })).status).toBe(402);
  });

  it('abandon gives a new ticket on the same track', async () => {
    const user = await createUser('react', 'django');
    const { data } = await api(user.id, 'POST', '/tickets', { starterTemplate: 'django' });

    const result = await api(user.id, 'POST', `/tickets/${data.ticket.id}/abandon`);

    expect(result.status).toBe(200);
    expect(result.data.newTicket.repo.fullName).toBe(`${user.id}/django`);
  });

  it('submits, checks CI and lists with the repository of the ticket', async () => {
    const user = await createUser('react', 'django');
    const { data } = await api(user.id, 'POST', '/tickets', { starterTemplate: 'django' });
    await api(user.id, 'POST', `/tickets/${data.ticket.id}/start`);

    const sent = await api(user.id, 'POST', `/tickets/${data.ticket.id}/submissions`);

    expect(sent.status).toBe(202);
    const django = expect.objectContaining({ owner: user.id, repo: 'django' });
    expect(github.getPullRequestAndDiff).toHaveBeenCalledWith(django);
    expect(github.getPullRequestEvidence).toHaveBeenCalledWith(django);
    await vi.waitFor(() => expect(github.getCommitCiState).toHaveBeenCalledWith(django));

    const list = await api(user.id, 'GET', '/submissions');
    expect(list.data.items[0].prUrl).toBe(`https://github.com/${user.id}/django/pull/7`);

    // The webhook counts only when it comes from the repository of the ticket.
    const hook = (track: string) =>
      processGitHubWebhook(
        {
          action: 'completed',
          repository: { full_name: `${user.id}/${track}` },
          workflow_run: { head_sha: 'cafe123', conclusion: 'success', html_url: 'run' },
        },
        randomUUID(),
        'workflow_run',
      );
    await hook('react');
    expect(applyCiResult).not.toHaveBeenCalled();

    // The webhook settles from the full CI state of the commit, not this one run.
    github.getCommitCiState.mockResolvedValue({ state: 'passed', runUrl: 'run' });
    await hook('django');
    expect(applyCiResult).toHaveBeenCalledTimes(1);
    expect(applyCiResult).toHaveBeenCalledWith(expect.any(String), { passed: true, runUrl: 'run' });
  });

  it('12 slow creates do not block the rest of the API', async () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    github.createStarterRepository.mockImplementation(async () => {
      await gate;
      const id = randomUUID();
      return { githubRepoId: id, fullName: `ada/${id}`, defaultBranch: 'main' };
    });
    const { createStarterRepo } = await import('../../src/services/github.service.js');
    const users = await Promise.all(Array.from({ length: 12 }, () => createUser()));

    const creates = users.map((user) => createStarterRepo(user.id, 'react'));
    try {
      await vi.waitFor(() => expect(github.createStarterRepository).toHaveBeenCalledTimes(12));
      const started = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      expect(Date.now() - started).toBeLessThan(1000);
    } finally {
      release();
    }
    await expect(Promise.all(creates)).resolves.toHaveLength(12);
  });

  it('a ticket from the old server gets the repository of its track, and can be submitted', async () => {
    const user = await createUser('react', 'django');
    const { data } = await api(user.id, 'POST', '/tickets', { starterTemplate: 'django' });
    const id = data.ticket.id;
    await api(user.id, 'POST', `/tickets/${id}/start`);
    await prisma.ticket.update({ where: { id }, data: { starterRepoId: null } });

    expect((await api(user.id, 'POST', `/tickets/${id}/submissions`)).status).toBe(202);

    const saved = await prisma.ticket.findUniqueOrThrow({
      where: { id },
      include: { starterRepo: true },
    });
    expect(saved.starterRepo?.starterTemplate).toBe('django');
  });

  it('the migration keeps old rows and links every ticket to the repository of its user', async () => {
    const sql = readFileSync(
      new URL('../../prisma/migrations/20261223120000_repo_per_track/migration.sql', import.meta.url),
      'utf8',
    ).replace(/^--.*$/gm, '');
    const schema = `mig_${randomUUID().replace(/-/g, '')}`;
    const rollback = new Error('rollback');

    await expect(
      prisma.$transaction(async (tx) => {
        const run = async (text: string) => {
          for (const part of text.split(';').filter((p) => p.trim())) await tx.$executeRawUnsafe(part);
        };
        await run(`
          CREATE SCHEMA ${schema};
          SET LOCAL search_path TO ${schema};
          CREATE TABLE "StarterRepo" ("id" TEXT PRIMARY KEY, "userId" TEXT, "starterTemplate" TEXT);
          CREATE UNIQUE INDEX "StarterRepo_userId_key" ON "StarterRepo"("userId");
          CREATE TABLE "Ticket" ("id" TEXT PRIMARY KEY, "userId" TEXT);
          INSERT INTO "StarterRepo" VALUES ('r1', 'u1', 'react'), ('r2', 'u2', 'django');
          INSERT INTO "Ticket" VALUES ('t1', 'u1'), ('t2', 'u1'), ('t3', 'u2'), ('t4', 'u3')
        `);
        await run(sql);
        const rows = await tx.$queryRawUnsafe<{ id: string; starterRepoId: string | null }[]>(
          'SELECT "id", "starterRepoId" FROM "Ticket" ORDER BY "id"',
        );
        expect(rows).toEqual([
          { id: 't1', starterRepoId: 'r1' },
          { id: 't2', starterRepoId: 'r1' },
          { id: 't3', starterRepoId: 'r2' },
          { id: 't4', starterRepoId: null },
        ]);
        throw rollback;
      }),
    ).rejects.toBe(rollback);
  });
});
