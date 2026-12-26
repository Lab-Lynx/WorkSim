import { Prisma, SubmissionStatus } from '@prisma/client';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { formatMoney } from '../serializers/payment.serializer.js';
import logger from '../utils/logger.js';
import { readEmailCountsToday } from './email-log.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_RANGE_DAYS = 30;
const ENDING_SOON_DAYS = 7;
const STUCK_AFTER_MS = 15 * 60 * 1000;
const REVENUE_CURRENCY = 'ETB';
const FUNNEL_STAGES = [
  'registered',
  'verified',
  'githubConnected',
  'repoCreated',
  'firstTicket',
  'firstScore',
  'paid',
  'certified',
] as const;

type FunnelStage = (typeof FUNNEL_STAGES)[number];

export interface OverviewRange {
  from: Date;
  to: Date;
}

/** Takes the place of a metric that could not be read, so the other cards still work (UC-35). */
export interface MetricError {
  error: string;
}

/** Dates are stored in UTC without a time zone, so the limits must not depend on the server's zone. */
const utc = (date: Date): Prisma.Sql =>
  Prisma.sql`(${date.toISOString()}::timestamptz AT TIME ZONE 'UTC')`;

/** Share from 0 to 1. It is 0 when there is nothing to compare with. */
const share = (part: number, whole: number): number =>
  whole === 0 ? 0 : Math.round((part / whole) * 10_000) / 10_000;

/** Every UTC day in the range, so a day without data is a zero and not a hole in the chart. */
const daysIn = ({ from, to }: OverviewRange): string[] => {
  const days: string[] = [];
  const day = new Date(from);
  day.setUTCHours(0, 0, 0, 0);
  for (; day <= to; day.setUTCDate(day.getUTCDate() + 1)) days.push(day.toISOString().slice(0, 10));
  return days;
};

/**
 * Users who registered in the range, and how many of them reached each stage (Doc 14 §14.8).
 * `conversion` compares each stage with the one before it.
 */
const readFunnel = async ({ from, to }: OverviewRange) => {
  const [counts] = await prisma.$queryRaw<Record<FunnelStage, number>[]>`
    WITH cohort AS (
      SELECT "id", "emailVerifiedAt" FROM "User"
      WHERE "createdAt" BETWEEN ${utc(from)} AND ${utc(to)}
    )
    SELECT
      count(*)::int AS "registered",
      count("emailVerifiedAt")::int AS "verified",
      count(*) FILTER (WHERE "id" IN (SELECT "userId" FROM "GitHubConnection"))::int AS "githubConnected",
      count(*) FILTER (WHERE "id" IN (SELECT "userId" FROM "StarterRepo"))::int AS "repoCreated",
      count(*) FILTER (WHERE "id" IN (SELECT "userId" FROM "Ticket"))::int AS "firstTicket",
      count(*) FILTER (WHERE "id" IN (
        SELECT t."userId" FROM "Evaluation" e
        JOIN "Submission" s ON s."id" = e."submissionId"
        JOIN "Ticket" t ON t."id" = s."ticketId"
        WHERE e."totalScore" IS NOT NULL
      ))::int AS "firstScore",
      count(*) FILTER (WHERE "id" IN (
        SELECT "userId" FROM "Payment" WHERE "status" = 'succeeded'
      ))::int AS "paid",
      count(*) FILTER (WHERE "id" IN (SELECT "userId" FROM "Certificate"))::int AS "certified"
    FROM cohort`;
  const funnel = counts!;
  const conversion = Object.fromEntries(
    FUNNEL_STAGES.slice(1).map((stage, i) => [stage, share(funnel[stage], funnel[FUNNEL_STAGES[i]!])]),
  ) as Record<Exclude<FunnelStage, 'registered'>, number>;
  return { ...funnel, conversion };
};

const readDailySignups = async (range: OverviewRange) => {
  const rows = await prisma.$queryRaw<{ date: string; count: number }[]>`
    SELECT to_char("createdAt", 'YYYY-MM-DD') AS "date", count(*)::int AS "count"
    FROM "User" WHERE "createdAt" BETWEEN ${utc(range.from)} AND ${utc(range.to)}
    GROUP BY 1`;
  const byDate = new Map(rows.map((row) => [row.date, row.count]));
  return daysIn(range).map((date) => ({ date, count: byDate.get(date) ?? 0 }));
};

/** Passes now, not in the range. A user counts once, with their last pass. */
const readPasses = async (now: Date) => {
  const soon = new Date(now.getTime() + ENDING_SOON_DAYS * DAY_MS);
  const [passes] = await prisma.$queryRaw<{ active: number; endingIn7Days: number }[]>`
    SELECT count(*)::int AS "active",
           count(*) FILTER (WHERE "end" <= ${utc(soon)})::int AS "endingIn7Days"
    FROM (
      SELECT max("currentPeriodEnd") AS "end" FROM "Subscription"
      WHERE "currentPeriodEnd" > ${utc(now)} GROUP BY "userId"
    ) AS passes`;
  return passes!;
};

const readRevenue = async (range: OverviewRange) => {
  const rows = await prisma.$queryRaw<{ date: string; amount: Prisma.Decimal }[]>`
    SELECT to_char(COALESCE("paidAt", "createdAt"), 'YYYY-MM-DD') AS "date", sum("amount") AS "amount"
    FROM "Payment"
    WHERE "status" = 'succeeded' AND "currency" = ${REVENUE_CURRENCY}
      AND COALESCE("paidAt", "createdAt") BETWEEN ${utc(range.from)} AND ${utc(range.to)}
    GROUP BY 1`;
  const byDate = new Map(rows.map((row) => [row.date, new Prisma.Decimal(row.amount)]));
  const zero = new Prisma.Decimal(0);
  return {
    currency: REVENUE_CURRENCY,
    total: formatMoney([...byDate.values()].reduce((sum, amount) => sum.plus(amount), zero)),
    byDay: daysIn(range).map((date) => ({ date, amount: formatMoney(byDate.get(date) ?? zero) })),
  };
};

const readSubmissions = async ({ from, to }: OverviewRange, now: Date) => {
  const [groups, processingOver15Min] = await Promise.all([
    prisma.submission.groupBy({
      by: ['status'],
      where: { submittedAt: { gte: from, lte: to } },
      _count: { _all: true },
    }),
    // Stuck now, whenever it was sent. updatedAt also moves when the user retries.
    prisma.submission.count({
      where: {
        status: { in: [SubmissionStatus.awaiting_ci, SubmissionStatus.evaluating] },
        updatedAt: { lt: new Date(now.getTime() - STUCK_AFTER_MS) },
      },
    }),
  ]);
  const byStatus = Object.fromEntries(
    Object.values(SubmissionStatus).map((status) => [
      status,
      groups.find((group) => group.status === status)?._count._all ?? 0,
    ]),
  ) as Record<SubmissionStatus, number>;
  return { byStatus, processingOver15Min };
};

/**
 * - ci: submissions whose CI failed, of all with a CI result
 * - evaluation: submissions that failed after CI passed, of all that finished after CI passed
 * - paymentVerification: checks that Verify.ET could not do, of all checks. A wrong reference or a
 *   low amount is the user's mistake, not a failure of the system
 */
const readFailureRates = async ({ from, to }: OverviewRange) => {
  const [[submissions], [payments]] = await Promise.all([
    prisma.$queryRaw<{ ciAll: number; ciFailed: number; evalAll: number; evalFailed: number }[]>`
      SELECT count("ciPassed")::int AS "ciAll",
             count(*) FILTER (WHERE NOT "ciPassed")::int AS "ciFailed",
             count(*) FILTER (WHERE "ciPassed" AND "status" IN ('completed', 'failed'))::int AS "evalAll",
             count(*) FILTER (WHERE "ciPassed" AND "status" = 'failed')::int AS "evalFailed"
      FROM "Submission" WHERE "submittedAt" BETWEEN ${utc(from)} AND ${utc(to)}`,
    prisma.$queryRaw<{ all: number; failed: number }[]>`
      SELECT count(*)::int AS "all", count(*) FILTER (WHERE "outcome" = 'provider_unavailable')::int AS "failed"
      FROM "PaymentAttempt" WHERE "createdAt" BETWEEN ${utc(from)} AND ${utc(to)}`,
  ]);
  return {
    evaluation: share(submissions!.evalFailed, submissions!.evalAll),
    ci: share(submissions!.ciFailed, submissions!.ciAll),
    paymentVerification: share(payments!.failed, payments!.all),
  };
};

const readEmail = async () => {
  const { sent, failed, softLimit } = await readEmailCountsToday();
  return { sentToday: sent, failedToday: failed, softLimit };
};

const readAi = async ({ from, to }: OverviewRange) => ({
  byProviderDay: await prisma.$queryRaw<
    {
      date: string;
      provider: string;
      calls: number;
      failures: number;
      inputTokens: number;
      outputTokens: number;
    }[]
  >`
    SELECT to_char("createdAt", 'YYYY-MM-DD') AS "date", "provider",
           count(*)::int AS "calls",
           count(*) FILTER (WHERE "outcome" <> 'ok')::int AS "failures",
           COALESCE(sum("inputTokens"), 0)::float8 AS "inputTokens",
           COALESCE(sum("outputTokens"), 0)::float8 AS "outputTokens"
    FROM "AiUsageLog" WHERE "createdAt" BETWEEN ${utc(from)} AND ${utc(to)}
    GROUP BY 1, 2 ORDER BY 1, 2`,
});

const orError = async <T>(metric: string, read: Promise<T>): Promise<T | MetricError> => {
  try {
    return await read;
  } catch (err) {
    logger.error({ err, metric }, 'Admin overview metric failed');
    return { error: 'This metric could not be loaded' };
  }
};

const compute = async (range: OverviewRange, now: Date) => {
  const [funnel, dailySignups, passes, revenue, submissions, failureRates, email, ai] =
    await Promise.all([
      orError('funnel', readFunnel(range)),
      orError('dailySignups', readDailySignups(range)),
      orError('passes', readPasses(now)),
      orError('revenue', readRevenue(range)),
      orError('submissions', readSubmissions(range, now)),
      orError('failureRates', readFailureRates(range)),
      orError('email', readEmail()),
      orError('ai', readAi(range)),
    ]);
  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString() },
    funnel,
    dailySignups,
    passes,
    revenue,
    submissions,
    failureRates,
    email,
    ai,
    generatedAt: now.toISOString(),
  };
};

export type AdminOverview = Awaited<ReturnType<typeof compute>>;

const cache = new Map<string, { expiresAt: number; overview: Promise<AdminOverview> }>();

/** For tests. */
export const clearOverviewCache = (): void => cache.clear();

/**
 * EP-40. The answer is kept for ADMIN_METRICS_CACHE_SECONDS (A-88). Requests that come while it
 * is being computed wait for the same answer, so many open admin pages cost one set of queries.
 */
export const getAdminOverview = async (
  input: { from?: Date; to?: Date } = {},
): Promise<AdminOverview> => {
  const now = Date.now();
  for (const [key, entry] of cache) if (entry.expiresAt <= now) cache.delete(key);

  const key = `${input.from?.toISOString() ?? ''}|${input.to?.toISOString() ?? ''}`;
  const cached = cache.get(key);
  if (cached) return cached.overview;

  const to = input.to ?? new Date(now);
  const from = input.from ?? new Date(to.getTime() - DEFAULT_RANGE_DAYS * DAY_MS);
  const overview = compute({ from, to }, new Date(now));
  cache.set(key, { expiresAt: now + env.ADMIN_METRICS_CACHE_SECONDS * 1000, overview });
  return overview;
};
