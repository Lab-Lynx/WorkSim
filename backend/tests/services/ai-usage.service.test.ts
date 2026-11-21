import { beforeEach, describe, expect, it, vi } from 'vitest';
import logger from '../../src/utils/logger.js';

const aiUsageLogCreate = vi.fn();
const aiUsageLogFindMany = vi.fn();

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    aiUsageLog: {
      create: aiUsageLogCreate,
      findMany: aiUsageLogFindMany,
    },
  },
}));

vi.mock('../../src/config/env.js', () => ({
  env: {},
}));

const { logAiCall, getAiDailySummary } = await import(
  '../../src/services/ai-usage.service.js'
);

describe('ai-usage.service (Doc 14 §14.2; FR-80; TC-87)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('logAiCall', () => {
    it('persists AI usage log entry to database', async () => {
      aiUsageLogCreate.mockResolvedValue({ id: 'log-1' });

      await logAiCall({
        userId: 'user-1',
        ticketId: 'ticket-1',
        provider: 'gemini',
        purpose: 'mentor',
        model: 'gemini-2.5-flash',
        inputTokens: 120,
        outputTokens: 45,
        latencyMs: 350,
        outcome: 'ok',
      });

      expect(aiUsageLogCreate).toHaveBeenCalledWith({
        data: {
          userId: 'user-1',
          ticketId: 'ticket-1',
          provider: 'gemini',
          purpose: 'mentor',
          model: 'gemini-2.5-flash',
          inputTokens: 120,
          outputTokens: 45,
          latencyMs: 350,
          outcome: 'ok',
        },
      });
    });

    it('supports all valid purposes and outcomes from spec', async () => {
      aiUsageLogCreate.mockResolvedValue({ id: 'log-2' });

      const purposes = [
        'ticket_generation',
        'mentor',
        'evaluation_feedback',
        'evaluation_score',
      ] as const;

      const outcomes = [
        'ok',
        'timeout',
        'rate_limited',
        'malformed',
        'error',
      ] as const;

      for (const purpose of purposes) {
        for (const outcome of outcomes) {
          await logAiCall({
            provider: 'groq',
            purpose,
            model: 'llama-3.3-70b-versatile',
            latencyMs: 500,
            outcome,
          });
        }
      }

      expect(aiUsageLogCreate).toHaveBeenCalledTimes(purposes.length * outcomes.length);
    });

    it('a logging failure never fails the AI call', async () => {
      aiUsageLogCreate.mockRejectedValue(new Error('DB connection lost'));
      const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => logger);

      await expect(
        logAiCall({
          provider: 'gemini',
          purpose: 'ticket_generation',
          model: 'gemini-2.5-flash',
          latencyMs: 1200,
          outcome: 'ok',
        }),
      ).resolves.toBeUndefined();

      expect(warnSpy).toHaveBeenCalledWith(
        expect.objectContaining({ err: expect.any(Error) }),
        expect.stringContaining('Failed to record AI usage log'),
      );
      warnSpy.mockRestore();
    });
  });

  describe('getAiDailySummary', () => {
    it('returns empty summary when no logs exist for the day', async () => {
      aiUsageLogFindMany.mockResolvedValue([]);

      const summary = await getAiDailySummary(new Date('2026-03-15T12:00:00.000Z'));

      expect(summary.totalCalls).toBe(0);
      expect(summary.totalInputTokens).toBe(0);
      expect(summary.totalOutputTokens).toBe(0);
      expect(summary.avgLatencyMs).toBe(0);
      expect(summary.byProvider).toEqual({});
      expect(summary.byPurpose).toEqual({});
      expect(summary.byOutcome).toEqual({});
    });

    it('aggregates daily AI usage counts and token totals accurately', async () => {
      aiUsageLogFindMany.mockResolvedValue([
        {
          provider: 'gemini',
          purpose: 'mentor',
          outcome: 'ok',
          inputTokens: 100,
          outputTokens: 50,
          latencyMs: 200,
        },
        {
          provider: 'gemini',
          purpose: 'ticket_generation',
          outcome: 'ok',
          inputTokens: 200,
          outputTokens: 100,
          latencyMs: 400,
        },
        {
          provider: 'groq',
          purpose: 'evaluation_feedback',
          outcome: 'rate_limited',
          inputTokens: null,
          outputTokens: null,
          latencyMs: 600,
        },
      ]);

      const summary = await getAiDailySummary(new Date('2026-03-15T00:00:00.000Z'));

      expect(summary.totalCalls).toBe(3);
      expect(summary.totalInputTokens).toBe(300);
      expect(summary.totalOutputTokens).toBe(150);
      expect(summary.avgLatencyMs).toBe(400); // (200 + 400 + 600) / 3
      expect(summary.byProvider).toEqual({ gemini: 2, groq: 1 });
      expect(summary.byPurpose).toEqual({
        mentor: 1,
        ticket_generation: 1,
        evaluation_feedback: 1,
      });
      expect(summary.byOutcome).toEqual({ ok: 2, rate_limited: 1 });
    });
  });
});
