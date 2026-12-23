import { Prisma, TicketStatus } from '@prisma/client';
import { prisma } from '../config/db.js';
import type { CommunicationBreakdown } from '../lib/scoring/communication.js';

/** A final score from here is high enough to look at when nothing shows how the work was done. */
export const HIGH_FINAL_SCORE = 90;

export interface IntegrityFlag {
  /**
   * - high_score_no_communication: high final score, no mentor messages and a very short PR text
   * - suspicious_text: the student's text looks like instructions to the AI evaluator
   */
  type: 'high_score_no_communication' | 'suspicious_text';
  ticketId: string;
}

/**
 * Hints for the admin user page (Doc 15 §15.7). They only show where to look. Nothing may block a
 * user or change a score because of them.
 *
 * The evaluator already judged the text and saved the result in `communicationBreakdown.flags`, so
 * "very short" has the same limit here as in scoring. Without evidence we do not know the PR text,
 * so there is no flag. Almost identical diffs of two users are not compared yet (issue #514).
 */
export const getIntegrityFlags = async (userId: string): Promise<IntegrityFlag[]> => {
  const evaluations = await prisma.evaluation.findMany({
    where: { submission: { ticket: { userId }, evidence: { not: Prisma.AnyNull } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: {
      totalScore: true,
      communicationBreakdown: true,
      submission: {
        select: { attempt: true, ticketId: true, ticket: { select: { status: true } } },
      },
    },
  });

  const suspicious = new Set<string>();
  const silent = new Set<string>();
  for (const { totalScore, communicationBreakdown, submission } of evaluations) {
    const flags = (communicationBreakdown as CommunicationBreakdown | null)?.flags;
    if (flags?.suspiciousText) suspicious.add(submission.ticketId);
    if (
      submission.attempt === 2 &&
      submission.ticket.status === TicketStatus.done &&
      totalScore?.gte(HIGH_FINAL_SCORE) &&
      flags?.zeroMentorMessages &&
      flags.missingPrDescription
    ) {
      silent.add(submission.ticketId);
    }
  }
  return [
    ...[...suspicious].map((ticketId) => ({ type: 'suspicious_text' as const, ticketId })),
    ...[...silent].map((ticketId) => ({ type: 'high_score_no_communication' as const, ticketId })),
  ];
};
