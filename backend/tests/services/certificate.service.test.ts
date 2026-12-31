import { Prisma } from '@prisma/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/config/db.js';
import { claimCertificate, getEligibility } from '../../src/services/certificate.service.js';

/** The rules that need no database. The rest is in certificates.integration.test.ts. */
type TaskSpec = { key: string; tier: 1 | 2 | 3; score: string | null };
type UserRow = { emailVerifiedAt: Date | null; disabledAt: Date | null };

const VERIFIED: UserRow = { emailVerifiedAt: new Date(), disabledAt: null };

const evalFor = (score: string | null) => ({
  feedback: '',
  requirementsMetScore: 60,
  correctnessTestsScore: 60,
  codeQualityScore: 60,
  problemSolvingScore: 60,
  totalScore: score === null ? null : new Prisma.Decimal(score),
  communicationBreakdown: null,
  createdAt: new Date(),
});

// Fake template keys are not in the catalog, so the task's tier comes from its stored content.
const dbWithTasks = (specs: TaskSpec[], user: UserRow = VERIFIED) =>
  ({
    user: { findUnique: async () => user },
    ticket: {
      findMany: async () =>
        specs.map((s) => ({
          templateKey: s.key,
          content: { title: 'Task', tier: s.tier },
          submissions: [{ evaluation: evalFor(s.score) }],
        })),
    },
  }) as unknown as Prisma.TransactionClient;

// Ten unique tasks spread 2 Tier-1 / 3 Tier-2 / 5 Tier-3, so only the scores decide eligibility.
const SPREAD_TIERS: (1 | 2 | 3)[] = [1, 1, 2, 2, 2, 3, 3, 3, 3, 3];
const tenTasks = (scores: string[]): TaskSpec[] =>
  scores.map((score, i) => ({ key: `k${i}`, tier: SPREAD_TIERS[i]!, score }));

const nine70 = Array<string>(9).fill('70');

describe('getEligibility: the average over unique tasks', () => {
  it.each([
    ['69.995 rounds up to 70.00', tenTasks([...nine70, '69.95']), '70.00', true],
    ['69.994 rounds down to 69.99', tenTasks([...nine70, '69.94']), '69.99', false],
    ['a score of 0 is counted, not dropped', tenTasks([...Array(9).fill('100'), '0']), '90.00', true],
  ])('%s', async (_name, specs, average, eligible) => {
    const result = await getEligibility(dbWithTasks(specs), 'user-1');
    expect([result.average.toFixed(2), result.eligible]).toEqual([average, eligible]);
  });
});

describe('getEligibility: unique tasks and the tier floor', () => {
  it('counts a repeated template only once', async () => {
    const twice: TaskSpec[] = [
      { key: 'a', tier: 3, score: '90' },
      { key: 'a', tier: 3, score: '90' },
    ];
    const result = await getEligibility(dbWithTasks(twice), 'user-1');
    expect(result.eligible).toBe(false);
    expect(result.missing).toContain('You need 9 more unique tasks.');
  });

  it('keeps the best score of a repeated template', async () => {
    const lowThenHigh: TaskSpec[] = [
      { key: 'a', tier: 3, score: '50' },
      { key: 'a', tier: 3, score: '90' },
    ];
    const result = await getEligibility(dbWithTasks(lowThenHigh), 'user-1');
    expect(result.average.toFixed(2)).toBe('90.00');
  });

  it('is not eligible on ten tasks that miss the tier spread', async () => {
    const allTier3 = Array.from({ length: 10 }, (_, i) => ({
      key: `k${i}`,
      tier: 3 as const,
      score: '90',
    }));
    const result = await getEligibility(dbWithTasks(allTier3), 'user-1');
    expect(result.eligible).toBe(false);
    expect(result.missing).toEqual(
      expect.arrayContaining([
        'You need 2 more Tier-1 tasks.',
        'You need 3 more Tier-2 tasks.',
      ]),
    );
  });

  it('is eligible on ten unique tasks across the tier floor at 70%', async () => {
    const result = await getEligibility(dbWithTasks(tenTasks(Array(10).fill('70'))), 'user-1');
    expect(result.eligible).toBe(true);
    expect(result.missing).toEqual([]);
  });
});

describe('getEligibility: the gates', () => {
  it('lists every gap, and no average advice, when there are no scores yet', async () => {
    const result = await getEligibility(dbWithTasks([]), 'user-1');
    expect(result.average.toFixed(2)).toBe('0.00');
    expect(result.missing).toEqual([
      'You need 10 more unique tasks.',
      'You need 2 more Tier-1 tasks.',
      'You need 3 more Tier-2 tasks.',
      'You need 3 more Tier-3 tasks.',
    ]);
  });

  it('asks an eligible user to verify their email', async () => {
    const result = await getEligibility(
      dbWithTasks(tenTasks(Array(10).fill('70')), { emailVerifiedAt: null, disabledAt: null }),
      'user-1',
    );
    expect(result.missing).toEqual(['Verify your email address.']);
  });

  it('blocks a disabled account', async () => {
    const result = await getEligibility(
      dbWithTasks(tenTasks(Array(10).fill('70')), { emailVerifiedAt: new Date(), disabledAt: new Date() }),
      'user-1',
    );
    expect(result.missing).toContain('Your account is disabled.');
  });
});

describe('claimCertificate', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('answers ALREADY_CERTIFIED when the database refuses a second certificate', async () => {
    vi.spyOn(prisma, '$transaction').mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(claimCertificate('user-1', 'Abebe')).rejects.toMatchObject({
      statusCode: 409,
      code: 'ALREADY_CERTIFIED',
    });
  });

  it('does not hide other database errors', async () => {
    const failure = new Prisma.PrismaClientKnownRequestError('Timed out', {
      code: 'P2028',
      clientVersion: 'test',
    });
    vi.spyOn(prisma, '$transaction').mockRejectedValue(failure);
    await expect(claimCertificate('user-1', 'Abebe')).rejects.toBe(failure);
  });
});
