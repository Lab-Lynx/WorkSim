import { randomBytes } from 'node:crypto';
import { Prisma, TicketStatus, type Certificate } from '@prisma/client';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { HTTP_STATUS } from '../constants/index.js';
import type { RubricScores } from '../lib/scoring/rubric.js';
import { serializeEvaluation } from '../serializers/evaluation.serializer.js';
import { getConceptName } from '../ticket-templates/concepts.js';
import { getTicketTemplateV2, hasTicketTemplateV2 } from '../ticket-templates/index.js';
import type { TicketContent } from '../types/domain.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import { AUDIT_ACTIONS, writeAuditLog, type AuditLogDbClient } from './audit.service.js';
import { lockUser } from './subscription.service.js';

const FINAL_ATTEMPT = 2;
const PUBLIC_ID_BYTES = 16;

/** One item of Certificate.taskSummaries. Tickets older than the concept catalog have no tier. */
export type CertificateTask = {
  templateKey: string;
  title: string;
  tier: 1 | 2 | 3 | null;
  score: number;
};

interface ScoredTask {
  templateKey: string;
  content: TicketContent;
  score: Prisma.Decimal;
  rubric: RubricScores;
}

export interface Eligibility {
  eligible: boolean;
  average: Prisma.Decimal;
  /** Plain sentences for the user. Empty when eligible. */
  missing: string[];
  tasks: ScoredTask[];
}

/** Rounded half up to 2 decimals. 0 when there is nothing to average. */
const averageOf = (values: Prisma.Decimal.Value[]): Prisma.Decimal =>
  values.length === 0
    ? new Prisma.Decimal(0)
    : Prisma.Decimal.sum(...values)
        .div(values.length)
        .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

/**
 * Done tickets with a final score, oldest first. The final evaluation is the one of attempt 2, as in
 * profile.service.ts: attempt 1 only gets feedback, and only attempt 2 sets a ticket to done.
 */
const findScoredTasks = async (
  db: Prisma.TransactionClient,
  userId: string,
): Promise<ScoredTask[]> => {
  const tickets = await db.ticket.findMany({
    where: { userId, status: TicketStatus.done },
    orderBy: { completedAt: 'asc' },
    include: {
      submissions: { where: { attempt: FINAL_ATTEMPT }, include: { evaluation: true } },
    },
  });
  return tickets.flatMap(({ templateKey, content, submissions }) => {
    const evaluation = submissions[0]?.evaluation ?? null;
    const rubric = serializeEvaluation(evaluation)?.scores;
    if (!rubric || !evaluation?.totalScore) return [];
    return [
      {
        templateKey,
        content: content as unknown as TicketContent,
        score: evaluation.totalScore,
        rubric,
      },
    ];
  });
};

const TIERS = [1, 2, 3] as const;

/** Minimum unique tasks per tier for a certificate (FR-90). Counts span every track the user did. */
const CERT_TIER_FLOOR: Record<1 | 2 | 3, number> = {
  1: env.CERT_MIN_TIER1,
  2: env.CERT_MIN_TIER2,
  3: env.CERT_MIN_TIER3,
};

/**
 * A task keeps the tier it was created with (content.tier). Pre-catalog tickets have none, so fall
 * back to the template catalog; a task whose template was retired stays untiered.
 */
const resolveTier = (templateKey: string, content: TicketContent): 1 | 2 | 3 | null =>
  content.tier ?? (hasTicketTemplateV2(templateKey) ? getTicketTemplateV2(templateKey).tier : null);

/**
 * One scored attempt per template, keeping the highest score. A repeated task is practice, so it
 * never earns a second slot toward the certificate (fairness for paying users). Ties keep the
 * earliest attempt, since findScoredTasks returns oldest first.
 */
const bestPerTemplate = (tasks: ScoredTask[]): ScoredTask[] => {
  const best = new Map<string, ScoredTask>();
  for (const task of tasks) {
    const prev = best.get(task.templateKey);
    if (!prev || task.score.gt(prev.score)) best.set(task.templateKey, task);
  }
  return [...best.values()];
};

const countByTier = (tasks: ScoredTask[]): Record<1 | 2 | 3, number> => {
  const counts: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
  for (const task of tasks) {
    const tier = resolveTier(task.templateKey, task.content);
    if (tier) counts[tier] += 1;
  }
  return counts;
};

/** The certificate rules (FR-90). EP-51 and the claim both use this function. */
export const getEligibility = async (
  db: Prisma.TransactionClient,
  userId: string,
): Promise<Eligibility> => {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { emailVerifiedAt: true, disabledAt: true },
  });
  if (!user) throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');

  // Only unique templates count. Tasks and tiers are pooled across every track the user did.
  const tasks = bestPerTemplate(await findScoredTasks(db, userId));
  const average = averageOf(tasks.map((task) => task.score));
  const tierCounts = countByTier(tasks);

  const missing: string[] = [];
  const tasksLeft = env.CERT_MIN_TASKS - tasks.length;
  if (tasksLeft > 0) {
    missing.push(`You need ${tasksLeft} more unique ${tasksLeft === 1 ? 'task' : 'tasks'}.`);
  }
  for (const tier of TIERS) {
    const tierLeft = CERT_TIER_FLOOR[tier] - tierCounts[tier];
    if (tierLeft > 0) {
      missing.push(`You need ${tierLeft} more Tier-${tier} ${tierLeft === 1 ? 'task' : 'tasks'}.`);
    }
  }
  if (tasks.length > 0 && average.lt(env.CERT_MIN_AVERAGE)) {
    missing.push(
      `Your average is ${average.toFixed(2)}%. You need ${env.CERT_MIN_AVERAGE}%. Complete another task to raise it.`,
    );
  }
  if (!user.emailVerifiedAt) missing.push('Verify your email address.');
  if (user.disabledAt) missing.push('Your account is disabled.');

  return { eligible: missing.length === 0, average, missing, tasks };
};

/** EP-53 */
export const getMyCertificate = (userId: string): Promise<Certificate | null> =>
  prisma.certificate.findUnique({ where: { userId } });

/** EP-51 */
export const getCertificateProgress = async (
  userId: string,
): Promise<{ eligibility: Eligibility; certificate: Certificate | null }> => {
  const [eligibility, certificate] = await Promise.all([
    getEligibility(prisma, userId),
    getMyCertificate(userId),
  ]);
  return { eligibility, certificate };
};

const unique = (values: string[]): string[] => [...new Set(values)];

/** Everything the certificate shows. It is copied once, so later scores do not change it (A-89). */
const takeSnapshot = ({ tasks, average }: Eligibility) => {
  const rubricAverage = (category: keyof RubricScores): number =>
    averageOf(tasks.map((task) => task.rubric[category])).toNumber();
  return {
    taskCount: tasks.length,
    averageScore: average,
    rubricAverages: {
      requirementsMet: rubricAverage('requirementsMet'),
      correctnessTests: rubricAverage('correctnessTests'),
      codeQuality: rubricAverage('codeQuality'),
      problemSolving: rubricAverage('problemSolving'),
    } satisfies RubricScores,
    // A ticket does not store its stack. The template it was made from has it.
    stacks: unique(
      tasks.flatMap(({ templateKey }) =>
        hasTicketTemplateV2(templateKey) ? [getTicketTemplateV2(templateKey).stack] : [],
      ),
    ),
    concepts: unique(tasks.flatMap(({ content }) => (content.concepts ?? []).map(getConceptName))),
    taskSummaries: tasks.map(
      ({ templateKey, content, score }): CertificateTask => ({
        templateKey,
        title: content.title,
        tier: resolveTier(templateKey, content),
        score: score.toNumber(),
      }),
    ),
  };
};

const alreadyCertified = (): ApiError =>
  new ApiError(
    HTTP_STATUS.CONFLICT,
    'You already have a certificate',
    API_ERROR_CODES.ALREADY_CERTIFIED,
  );

/**
 * EP-52. A user gets one certificate, also when it was revoked (FR-96). The lock makes a second
 * claim at the same moment wait, so it finds the first certificate.
 */
export const claimCertificate = async (
  userId: string,
  displayName: string,
): Promise<Certificate> => {
  try {
    return await prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      if (await tx.certificate.findUnique({ where: { userId } })) throw alreadyCertified();

      const eligibility = await getEligibility(tx, userId);
      if (!eligibility.eligible) {
        throw new ApiError(
          HTTP_STATUS.CONFLICT,
          `You cannot claim a certificate yet. ${eligibility.missing.join(' ')}`,
          API_ERROR_CODES.NOT_ELIGIBLE,
        );
      }
      return tx.certificate.create({
        data: {
          userId,
          displayName,
          publicId: randomBytes(PUBLIC_ID_BYTES).toString('base64url'),
          ...takeSnapshot(eligibility),
        },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw alreadyCertified();
    }
    throw error;
  }
};

/** EP-54 */
export const getPublicCertificate = async (publicId: string): Promise<Certificate> => {
  const certificate = await prisma.certificate.findUnique({ where: { publicId } });
  if (!certificate) throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Certificate not found');
  return certificate;
};

/** EP-49: the revocation and its audit row are saved together or not at all. */
export const revokeCertificate = async (
  adminId: string,
  certificateId: string,
  reason: string,
): Promise<Certificate> =>
  prisma.$transaction(async (tx) => {
    const revoked = await tx.certificate.updateMany({
      where: { id: certificateId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
    const certificate = await tx.certificate.findUnique({ where: { id: certificateId } });
    if (!certificate) throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Certificate not found');
    if (revoked.count !== 1) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'This certificate is already revoked',
        API_ERROR_CODES.ALREADY_DECIDED,
      );
    }
    await writeAuditLog(
      {
        actorId: adminId,
        action: AUDIT_ACTIONS.CERTIFICATE_REVOKE,
        targetType: 'certificate',
        targetId: certificateId,
        note: reason,
      },
      tx as unknown as AuditLogDbClient,
    );
    return certificate;
  });
