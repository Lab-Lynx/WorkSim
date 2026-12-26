/**
 * Communication Rubric Scoring Rules Enforced in Code
 * Spec: Doc 15 §15.6, FR-87, A-96, Doc 17 §17.7, PB-036
 */

export const GENERIC_COMMIT_WORDS = new Set(['fix', 'update', 'changes', 'wip', 'change', 'fixes']);

export const ZERO_MENTOR_MESSAGES_TIP = 'One clear question can save time.';

export const MAX_TIPS_COUNT = 3;
export const MAX_TIP_LENGTH = 160;

/**
 * Checks if a commit message is generic (e.g., 'fix', 'update', 'changes', 'wip').
 */
export function isGenericCommitMessage(rawMessage: string): boolean {
  if (!rawMessage) return true;
  // Clean punctuation and whitespace, then lowercase
  const cleaned = rawMessage
    .trim()
    .toLowerCase()
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');

  if (GENERIC_COMMIT_WORDS.has(cleaned)) {
    return true;
  }

  // Also match cases like "fix: fix" or single generic word without symbols
  return false;
}

export interface RawCommunicationInput {
  mentorQuestions?: number | null;
  prAndCommits?: number | null;
  responseToFeedback?: number | null;
  tips?: string[];
}

export interface CommunicationContext {
  attempt: 1 | 2;
  prDescription?: string | null;
  commits?: Array<{ message: string } | string>;
  mentorMessageCount?: number;
  suspiciousText?: boolean;
}

export interface CommunicationBreakdown {
  mentorQuestions: number;
  prAndCommits: number;
  responseToFeedback: number | null;
  totalScore: number | null;
  tips: string[];
  flags?: {
    suspiciousText?: boolean;
    missingPrDescription?: boolean;
    allGenericCommits?: boolean;
    zeroMentorMessages?: boolean;
  };
}

function clamp(value: number, min = 0, max = 100): number {
  if (Number.isNaN(value)) return min;
  return Math.min(Math.max(Math.round(value), min), max);
}

/**
 * Calculates the communication breakdown and category score enforcing all business rules in code.
 */
export function calculateCommunicationScore(
  raw: RawCommunicationInput,
  context: CommunicationContext,
): CommunicationBreakdown {
  const { attempt, prDescription, commits, mentorMessageCount = 0, suspiciousText = false } = context;

  let mentorQuestions = clamp(raw.mentorQuestions ?? 50);
  let prAndCommits = clamp(raw.prAndCommits ?? 50);

  const missingPrDescription = !prDescription || prDescription.trim().length < 20;
  if (missingPrDescription) {
    // PR description missing or under 20 chars -> prAndCommits <= 40
    prAndCommits = Math.min(prAndCommits, 40);
  }

  const zeroMentorMessages = mentorMessageCount === 0;
  if (zeroMentorMessages) {
    // Zero mentor messages -> mentorQuestions = 50
    mentorQuestions = 50;
  }

  let allGenericCommits = false;
  if (commits && commits.length > 0) {
    allGenericCommits = commits.every((commit) => {
      const msg = typeof commit === 'string' ? commit : commit.message;
      return isGenericCommitMessage(msg);
    });

    if (allGenericCommits) {
      // All commit messages generic -> prAndCommits <= 50
      prAndCommits = Math.min(prAndCommits, 50);
    }
  }

  // Tips preparation
  const rawTips = Array.isArray(raw.tips) ? [...raw.tips] : [];
  if (zeroMentorMessages && !rawTips.some((t) => t.toLowerCase().includes('one clear question can save time'))) {
    rawTips.unshift(ZERO_MENTOR_MESSAGES_TIP);
  }

  const tips = rawTips
    .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    .slice(0, MAX_TIPS_COUNT)
    .map((t) => (t.length > MAX_TIP_LENGTH ? t.slice(0, MAX_TIP_LENGTH) : t));

  if (attempt === 1) {
    return {
      mentorQuestions,
      prAndCommits,
      responseToFeedback: null,
      totalScore: null,
      tips,
      flags: {
        suspiciousText,
        missingPrDescription,
        allGenericCommits,
        zeroMentorMessages,
      },
    };
  }

  // Attempt 2: responseToFeedback is scored and weighted total computed
  const responseToFeedback = clamp(raw.responseToFeedback ?? 70);
  const totalScore = clamp(
    Math.round(0.4 * mentorQuestions + 0.3 * prAndCommits + 0.3 * responseToFeedback),
  );

  return {
    mentorQuestions,
    prAndCommits,
    responseToFeedback,
    totalScore,
    tips,
    flags: {
      suspiciousText,
      missingPrDescription,
      allGenericCommits,
      zeroMentorMessages,
    },
  };
}
