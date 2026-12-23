import { Prisma } from '@prisma/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/config/db.js';
import { claimCertificate, getEligibility } from '../../src/services/certificate.service.js';

/** The rules that need no database. The rest is in certificates.integration.test.ts. */
const dbWith = (scores: (string | null)[]) =>
  ({
    user: { findUnique: async () => ({ emailVerifiedAt: new Date(), disabledAt: null }) },
    ticket: {
      findMany: async () =>
        scores.map((score) => ({
          templateKey: 'react-add-button',
          content: { title: 'Task' },
          submissions: [
            {
              evaluation: {
                feedback: '',
                requirementsMetScore: 60,
                correctnessTestsScore: 60,
                codeQualityScore: 60,
                problemSolvingScore: 60,
                totalScore: score === null ? null : new Prisma.Decimal(score),
                communicationBreakdown: null,
                createdAt: new Date(),
              },
            },
          ],
        })),
    },
  }) as unknown as Prisma.TransactionClient;

describe('getEligibility: the average', () => {
  it.each([
    ['TC-128: 59.995 rounds up to 60.00', ['60', '60', '60', '60', '60', '59.97'], '60.00', true],
    ['59.9933 rounds down to 59.99', ['60', '60', '60', '60', '60', '59.96'], '59.99', false],
    ['decimals add up exactly', ['60.1', '60.2', '59.9', '59.9', '59.9'], '60.00', true],
    ['a score of 0 counts', ['100', '100', '100', '100', '0'], '80.00', true],
  ])('%s', async (_name, scores, average, eligible) => {
    const result = await getEligibility(dbWith(scores), 'user-1');
    expect([result.average.toFixed(2), result.eligible]).toEqual([average, eligible]);
  });

  it('is 0 and gives no advice about the average when there is no score yet', async () => {
    const result = await getEligibility(dbWith([null]), 'user-1');
    expect(result.average.toFixed(2)).toBe('0.00');
    expect(result.missing).toEqual(['You need 5 more tasks.']);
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
