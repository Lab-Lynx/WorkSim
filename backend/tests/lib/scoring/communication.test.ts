import { describe, expect, it } from 'vitest';
import {
  calculateCommunicationScore,
  isGenericCommitMessage,
} from '../../../src/lib/scoring/communication.js';

describe('communication scoring rules (Doc 15 §15.6, FR-87, Doc 17 §17.7, PB-036)', () => {
  it('TC-114: computes category score as round(0.4*m + 0.3*p + 0.3*r) on attempt 2', () => {
    const result = calculateCommunicationScore(
      {
        mentorQuestions: 80,
        prAndCommits: 70,
        responseToFeedback: 90,
        tips: ['Clear PR description', 'Good commit structure'],
      },
      {
        attempt: 2,
        prDescription: 'Detailed explanation of how the feature was implemented and tested.',
        commits: [{ message: 'feat: add cart state management' }],
        mentorMessageCount: 2,
      },
    );

    // 0.4*80 + 0.3*70 + 0.3*90 = 32 + 21 + 27 = 80
    expect(result.mentorQuestions).toBe(80);
    expect(result.prAndCommits).toBe(70);
    expect(result.responseToFeedback).toBe(90);
    expect(result.totalScore).toBe(80);
    expect(result.tips).toHaveLength(2);
  });

  it('TC-113: on attempt 1, responseToFeedback is null and totalScore is null', () => {
    const result = calculateCommunicationScore(
      {
        mentorQuestions: 75,
        prAndCommits: 65,
        responseToFeedback: 85,
        tips: ['Nice start'],
      },
      {
        attempt: 1,
        prDescription: 'A valid description of the bug fix with enough characters.',
        commits: [{ message: 'fix: resolve race condition in auth' }],
        mentorMessageCount: 1,
      },
    );

    expect(result.mentorQuestions).toBe(75);
    expect(result.prAndCommits).toBe(65);
    expect(result.responseToFeedback).toBeNull();
    expect(result.totalScore).toBeNull();
  });

  it('TC-110: missing or under 20 chars PR description caps prAndCommits at 40', () => {
    // Case 1: missing description
    const resMissing = calculateCommunicationScore(
      {
        mentorQuestions: 80,
        prAndCommits: 90,
        responseToFeedback: 80,
      },
      {
        attempt: 2,
        prDescription: null,
        commits: [{ message: 'feat: add button' }],
        mentorMessageCount: 1,
      },
    );
    expect(resMissing.prAndCommits).toBe(40);

    // Case 2: short description (< 20 chars)
    const resShort = calculateCommunicationScore(
      {
        mentorQuestions: 80,
        prAndCommits: 85,
        responseToFeedback: 80,
      },
      {
        attempt: 2,
        prDescription: 'fixed bug.', // 10 chars
        commits: [{ message: 'feat: add button' }],
        mentorMessageCount: 1,
      },
    );
    expect(resShort.prAndCommits).toBe(40);

    // Case 3: model already gave <= 40, stays at that lower score
    const resLower = calculateCommunicationScore(
      {
        mentorQuestions: 80,
        prAndCommits: 30,
        responseToFeedback: 80,
      },
      {
        attempt: 2,
        prDescription: 'short',
        commits: [{ message: 'feat: add button' }],
        mentorMessageCount: 1,
      },
    );
    expect(resLower.prAndCommits).toBe(30);
  });

  it('TC-111: zero mentor messages gives mentorQuestions = 50 and adds tip', () => {
    const result = calculateCommunicationScore(
      {
        mentorQuestions: 90,
        prAndCommits: 80,
        responseToFeedback: 80,
        tips: ['Good PR'],
      },
      {
        attempt: 2,
        prDescription: 'This is a sufficiently long description explaining the solution.',
        commits: [{ message: 'feat: implement solution' }],
        mentorMessageCount: 0,
      },
    );

    expect(result.mentorQuestions).toBe(50);
    const hasTip = result.tips.some((tip) =>
      tip.toLowerCase().includes('one clear question can save time'),
    );
    expect(hasTip).toBe(true);
  });

  it('TC-112: all-generic commit messages cap prAndCommits at 50', () => {
    const genericCommits = [
      { message: 'fix' },
      { message: 'UPDATE' },
      { message: 'changes.' },
      { message: 'wip' },
    ];

    const result = calculateCommunicationScore(
      {
        mentorQuestions: 70,
        prAndCommits: 85,
        responseToFeedback: 80,
      },
      {
        attempt: 2,
        prDescription: 'A sufficiently long description explaining all the changes in detail.',
        commits: genericCommits,
        mentorMessageCount: 1,
      },
    );

    expect(result.prAndCommits).toBe(50);
  });

  it('TC-112: non-generic commit messages do not trigger the 50 cap', () => {
    const mixedCommits = [
      { message: 'fix' },
      { message: 'feat: implement ticket selection algorithm' },
    ];

    const result = calculateCommunicationScore(
      {
        mentorQuestions: 70,
        prAndCommits: 85,
        responseToFeedback: 80,
      },
      {
        attempt: 2,
        prDescription: 'A sufficiently long description explaining all the changes in detail.',
        commits: mixedCommits,
        mentorMessageCount: 1,
      },
    );

    expect(result.prAndCommits).toBe(85);
  });

  it('TC-109: clamps scores to 0-100 and limits tips to at most 3 of max 160 chars', () => {
    const longTip = 'x'.repeat(200);
    const result = calculateCommunicationScore(
      {
        mentorQuestions: 150,
        prAndCommits: -20,
        responseToFeedback: 110,
        tips: ['Tip 1', 'Tip 2', longTip, 'Tip 4', 'Tip 5'],
      },
      {
        attempt: 2,
        prDescription: 'A sufficiently long description explaining all the changes in detail.',
        commits: [{ message: 'feat: add something meaningful' }],
        mentorMessageCount: 1,
      },
    );

    expect(result.mentorQuestions).toBe(100);
    expect(result.prAndCommits).toBe(0);
    expect(result.responseToFeedback).toBe(100);
    expect(result.tips.length).toBeLessThanOrEqual(3);
    for (const tip of result.tips) {
      expect(tip.length).toBeLessThanOrEqual(160);
    }
  });

  describe('isGenericCommitMessage', () => {
    it('identifies generic commit messages', () => {
      expect(isGenericCommitMessage('fix')).toBe(true);
      expect(isGenericCommitMessage('FIX')).toBe(true);
      expect(isGenericCommitMessage('update')).toBe(true);
      expect(isGenericCommitMessage('changes')).toBe(true);
      expect(isGenericCommitMessage('wip')).toBe(true);
      expect(isGenericCommitMessage('fix.')).toBe(true);
    });

    it('rejects specific commit messages', () => {
      expect(isGenericCommitMessage('fix: prevent null pointer exception')).toBe(false);
      expect(isGenericCommitMessage('update user authentication flow')).toBe(false);
      expect(isGenericCommitMessage('refactor cart state')).toBe(false);
    });
  });
});
