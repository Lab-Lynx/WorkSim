import { prisma } from '../config/db.js';
import logger from '../utils/logger.js';

export type AiProvider = 'gemini' | 'groq' | 'glm';

export type AiPurpose =
  | 'ticket_generation'
  | 'mentor'
  | 'evaluation_feedback'
  | 'evaluation_score';

export type AiOutcome =
  | 'ok'
  | 'timeout'
  | 'rate_limited'
  | 'malformed'
  | 'error';

export interface LogAiCallInput {
  userId?: string | null;
  ticketId?: string | null;
  provider: AiProvider | string;
  purpose: AiPurpose | string;
  model: string;
  inputTokens?: number | null;
  outputTokens?: number | null;
  latencyMs: number;
  outcome: AiOutcome | string;
}

export interface AiDailySummary {
  date: string;
  totalCalls: number;
  byProvider: Record<string, number>;
  byPurpose: Record<string, number>;
  byOutcome: Record<string, number>;
  totalInputTokens: number;
  totalOutputTokens: number;
  avgLatencyMs: number;
}

/**
 * Log an AI API call to the database (Doc 14 §14.2 / FR-80 / TC-87).
 * A logging failure must never fail the underlying AI call.
 */
export async function logAiCall(input: LogAiCallInput): Promise<void> {
  try {
    await prisma.aiUsageLog.create({
      data: {
        userId: input.userId ?? null,
        ticketId: input.ticketId ?? null,
        provider: input.provider,
        purpose: input.purpose,
        model: input.model,
        inputTokens: input.inputTokens ?? null,
        outputTokens: input.outputTokens ?? null,
        latencyMs: Math.max(0, Math.round(input.latencyMs)),
        outcome: input.outcome,
      },
    });
  } catch (err) {
    logger.warn({ err }, 'Failed to record AI usage log');
  }
}

/**
 * Aggregate daily AI usage summary for admin analytics (Doc 17 §17.5).
 */
export async function getAiDailySummary(targetDate: Date = new Date()): Promise<AiDailySummary> {
  const startOfDay = new Date(
    Date.UTC(
      targetDate.getUTCFullYear(),
      targetDate.getUTCMonth(),
      targetDate.getUTCDate(),
      0,
      0,
      0,
      0,
    ),
  );
  const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

  const logs = await prisma.aiUsageLog.findMany({
    where: {
      createdAt: {
        gte: startOfDay,
        lt: endOfDay,
      },
    },
    select: {
      provider: true,
      purpose: true,
      outcome: true,
      inputTokens: true,
      outputTokens: true,
      latencyMs: true,
    },
  });

  const summary: AiDailySummary = {
    date: startOfDay.toISOString().slice(0, 10),
    totalCalls: logs.length,
    byProvider: {},
    byPurpose: {},
    byOutcome: {},
    totalInputTokens: 0,
    totalOutputTokens: 0,
    avgLatencyMs: 0,
  };

  if (logs.length === 0) {
    return summary;
  }

  let totalLatency = 0;

  for (const log of logs) {
    summary.byProvider[log.provider] = (summary.byProvider[log.provider] || 0) + 1;
    summary.byPurpose[log.purpose] = (summary.byPurpose[log.purpose] || 0) + 1;
    summary.byOutcome[log.outcome] = (summary.byOutcome[log.outcome] || 0) + 1;

    if (log.inputTokens) {
      summary.totalInputTokens += log.inputTokens;
    }
    if (log.outputTokens) {
      summary.totalOutputTokens += log.outputTokens;
    }
    totalLatency += log.latencyMs;
  }

  summary.avgLatencyMs = Math.round(totalLatency / logs.length);
  return summary;
}
