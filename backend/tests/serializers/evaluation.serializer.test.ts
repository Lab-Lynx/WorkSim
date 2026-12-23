import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import { serializeEvaluation } from '../../src/serializers/evaluation.serializer.js';

describe('serializeEvaluation (doc 8 §8.15, D-25)', () => {
  it('maps DB *Score columns to API scores keys (attempt 2)', () => {
    const createdAt = new Date('2026-04-01T00:00:00.000Z');
    const result = serializeEvaluation({
      feedback: 'Solid work',
      requirementsMetScore: 85,
      correctnessTestsScore: 90,
      codeQualityScore: 80,
      problemSolvingScore: 75,
      totalScore: new Prisma.Decimal('83.25'),
      communicationBreakdown: null,
      createdAt,
    });

    expect(result).toEqual({
      feedback: 'Solid work',
      scores: {
        requirementsMet: 85,
        correctnessTests: 90,
        codeQuality: 80,
        problemSolving: 75,
        total: 83.25,
      },
      communication: null,
      createdAt: createdAt.toISOString(),
    });
    expect(result).not.toHaveProperty('requirementsMetScore');
    expect(typeof result!.scores!.total).toBe('number');
  });

  it('returns scores: null for attempt-1 style null score columns', () => {
    const createdAt = new Date('2026-04-02T00:00:00.000Z');
    const result = serializeEvaluation({
      feedback: 'Fix the tests first',
      requirementsMetScore: null,
      correctnessTestsScore: null,
      codeQualityScore: null,
      problemSolvingScore: null,
      totalScore: null,
      communicationBreakdown: null,
      createdAt,
    });

    expect(result).toEqual({
      feedback: 'Fix the tests first',
      scores: null,
      communication: null,
      createdAt: createdAt.toISOString(),
    });
  });

  it('returns null when evaluation is absent', () => {
    expect(serializeEvaluation(null)).toBeNull();
  });

  describe('communication (Doc 14 §14.8, FR-95)', () => {
    const withBreakdown = (communicationBreakdown: Prisma.JsonValue) =>
      serializeEvaluation({
        feedback: 'ok',
        requirementsMetScore: null,
        correctnessTestsScore: null,
        codeQualityScore: null,
        problemSolvingScore: null,
        totalScore: null,
        communicationBreakdown,
        createdAt: new Date(),
      })!.communication;

    it('returns only the public keys and hides evaluator-only data', () => {
      expect(
        withBreakdown({
          mentorQuestions: 72,
          prAndCommits: 55,
          responseToFeedback: 60,
          totalScore: 62,
          tips: ['Say what you tried.'],
          flags: { suspiciousText: true },
        }),
      ).toEqual({
        mentorQuestions: 72,
        prAndCommits: 55,
        responseToFeedback: 60,
        tips: ['Say what you tried.'],
      });
    });

    it('keeps responseToFeedback null after the first review', () => {
      expect(
        withBreakdown({ mentorQuestions: 0, prAndCommits: 40, responseToFeedback: null, tips: [] }),
      ).toMatchObject({ mentorQuestions: 0, responseToFeedback: null });
    });

    it('returns null when the breakdown is missing or malformed', () => {
      for (const value of [null, 'text', [], {}, { mentorQuestions: '72', prAndCommits: 1 }]) {
        expect(withBreakdown(value)).toBeNull();
      }
    });
  });
});
