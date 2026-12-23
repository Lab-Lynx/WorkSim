import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calculateCommunicationScore } from '../../src/lib/scoring/communication.js';

const findMany = vi.fn();
vi.mock('../../src/config/db.js', () => ({ prisma: { evaluation: { findMany } } }));

const { getIntegrityFlags, HIGH_FINAL_SCORE } = await import(
  '../../src/services/integrity-flags.service.js'
);

type Context = Parameters<typeof calculateCommunicationScore>[1];

/** The flags come from the real scoring code, so a renamed flag there makes these tests fail. */
const evaluation = (score: number | null, context: Partial<Context> = {}, status = 'done') => {
  const attempt = score === null ? 1 : 2;
  return {
    totalScore: score === null ? null : new Prisma.Decimal(score),
    communicationBreakdown: calculateCommunicationScore({}, { attempt, ...context }),
    submission: { attempt, ticketId: 't1', ticket: { status } },
  };
};
const LONG_TEXT = { prDescription: 'I changed the button because it was hard to see.' };

describe('integrity-flags.service (Doc 15 §15.7)', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ['a high score, no mentor messages and a short PR text', evaluation(HIGH_FINAL_SCORE), true],
    ['a score just under the limit', evaluation(HIGH_FINAL_SCORE - 0.01), false],
    ['a longer PR text', evaluation(100, LONG_TEXT), false],
    ['one mentor message', evaluation(100, { mentorMessageCount: 1 }), false],
    ['a ticket that is not done', evaluation(100, {}, 'resubmitted'), false],
    ['the first attempt, which has no score', evaluation(null), false],
  ])('high_score_no_communication: %s', async (_name, row, flagged) => {
    findMany.mockResolvedValue([row]);
    expect(await getIntegrityFlags('u1')).toEqual(
      flagged ? [{ type: 'high_score_no_communication', ticketId: 't1' }] : [],
    );
  });

  it('suspicious_text: once for a ticket, from any attempt and with any score', async () => {
    const context = { ...LONG_TEXT, suspiciousText: true };
    findMany.mockResolvedValue([evaluation(10, context), evaluation(null, context)]);
    expect(await getIntegrityFlags('u1')).toEqual([{ type: 'suspicious_text', ticketId: 't1' }]);
  });

  it('works with evaluations from before these flags existed', async () => {
    findMany.mockResolvedValue([
      { ...evaluation(100), communicationBreakdown: null },
      { ...evaluation(100), communicationBreakdown: { mentorQuestions: 50, prAndCommits: 40 } },
    ]);
    expect(await getIntegrityFlags('u1')).toEqual([]);
  });
});
