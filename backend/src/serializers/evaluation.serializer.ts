import type { Prisma } from '@prisma/client';

/** Doc 14 §14.8 Communication object. */
export type SerializedCommunication = {
  mentorQuestions: number;
  prAndCommits: number;
  responseToFeedback: number | null;
  tips: string[];
};

export type SerializeEvaluationInput = {
  feedback: string;
  requirementsMetScore: number | null;
  correctnessTestsScore: number | null;
  codeQualityScore: number | null;
  problemSolvingScore: number | null;
  totalScore: Prisma.Decimal | number | null;
  communicationBreakdown: Prisma.JsonValue;
  createdAt: Date;
} | null;

export type SerializedEvaluation = {
  feedback: string;
  scores: {
    requirementsMet: number;
    correctnessTests: number;
    codeQuality: number;
    problemSolving: number;
    total: number;
  } | null;
  communication: SerializedCommunication | null;
  createdAt: string;
} | null;

/**
 * Picks only the public keys (FR-95). The stored JSON also holds evaluator-only data,
 * such as the suspicious-text flag, which must never reach the student.
 */
const serializeCommunication = (breakdown: Prisma.JsonValue): SerializedCommunication | null => {
  if (!breakdown || typeof breakdown !== 'object' || Array.isArray(breakdown)) return null;

  const { mentorQuestions, prAndCommits, responseToFeedback, tips } = breakdown;
  if (typeof mentorQuestions !== 'number' || typeof prAndCommits !== 'number') return null;

  return {
    mentorQuestions,
    prAndCommits,
    responseToFeedback: typeof responseToFeedback === 'number' ? responseToFeedback : null,
    tips: Array.isArray(tips) ? tips.filter((tip) => typeof tip === 'string') : [],
  };
};

/**
 * Doc 5 Evaluation + D-25 rename: DB *Score/totalScore → API scores.* keys.
 * Attempt 1 (null score columns) → scores: null.
 */
export const serializeEvaluation = (
  evaluation: SerializeEvaluationInput,
): SerializedEvaluation => {
  if (!evaluation) return null;

  const scoresAreNull =
    evaluation.requirementsMetScore === null ||
    evaluation.correctnessTestsScore === null ||
    evaluation.codeQualityScore === null ||
    evaluation.problemSolvingScore === null ||
    evaluation.totalScore === null;

  return {
    feedback: evaluation.feedback,
    scores: scoresAreNull
      ? null
      : {
          requirementsMet: evaluation.requirementsMetScore as number,
          correctnessTests: evaluation.correctnessTestsScore as number,
          codeQuality: evaluation.codeQualityScore as number,
          problemSolving: evaluation.problemSolvingScore as number,
          total: Number(evaluation.totalScore),
        },
    communication: serializeCommunication(evaluation.communicationBreakdown),
    createdAt: evaluation.createdAt.toISOString(),
  };
};
