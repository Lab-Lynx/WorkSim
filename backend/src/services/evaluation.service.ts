import {
  Prisma,
  type Evaluation,
  type MentorMessage,
  type Submission,
  type Ticket,
} from '@prisma/client';
import { prisma } from '../config/db.js';
import ApiError from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/index.js';
import {
  calculateWeightedScore as calculateRubricWeightedScore,
  type RubricScores,
} from '../lib/scoring/rubric.js';
import { callEvaluatorModel } from '../integrations/groq.js';
import { env } from '../config/env.js';
import { containsSuspiciousInjection, formatUntrustedEvidence } from '../lib/ai/untrusted-text.js';
import { calculateCommunicationScore } from '../lib/scoring/communication.js';
import { getConcept } from '../ticket-templates/concepts.js';
import type {
  EvaluationInput,
  MentorTranscriptMessage,
  TicketContent,
} from '../types/domain.js';

/** Stored with every evaluation. Change it when the evaluator prompt changes. */
const EVALUATION_PROMPT_VERSION = '1';

export function calculateWeightedScore(scores: RubricScores): number {
  return calculateRubricWeightedScore(scores);
}

const assertAiBudget = (
  submission: Submission,
  ticket: Pick<Ticket, 'content'>,
  transcript: MentorMessage[] | undefined,
): void => {
  const ticketBytes = Buffer.byteLength(JSON.stringify(ticket.content), 'utf8');
  const diffBytes = Buffer.byteLength(submission.diff, 'utf8');
  const transcriptBytes = transcript
    ? transcript.reduce((total, message) => total + Buffer.byteLength(message.content, 'utf8'), 0)
    : 0;
  if (ticketBytes + diffBytes + transcriptBytes > env.AI_TICKET_MAX_INPUT_BYTES) {
    throw new ApiError(HTTP_STATUS.TOO_MANY_REQUESTS, 'AI usage limit reached for this ticket');
  }
};

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

function validateTicketContent(rawContent: unknown): TicketContent {
  if (!rawContent || typeof rawContent !== 'object') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Malformed ticket content');
  }

  const content = rawContent as Record<string, unknown>;
  const requiredStringFields: (keyof TicketContent)[] = [
    'title',
    'scenario',
    'category',
    'difficulty',
  ];

  for (const field of requiredStringFields) {
    if (typeof content[field] !== 'string' || (content[field] as string).trim().length === 0) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `Malformed ticket content: missing or invalid ${field}`,
      );
    }
  }

  if (
    !isStringArray(content.touchedFiles) ||
    !isStringArray(content.acceptanceCriteria) ||
    !isStringArray(content.testChecklist)
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Malformed ticket content: invalid list fields',
    );
  }

  return content as unknown as TicketContent;
}

export function buildEvaluationInput(
  submission: Pick<Submission, 'attempt' | 'diff' | 'ciPassed'> & {
    evidence?: unknown;
  },
  ticket: Pick<Ticket, 'content'> & { concepts?: string[] },
  transcript?: Pick<MentorMessage, 'role' | 'content'>[],
  attempt1Feedback?: string | null,
): EvaluationInput {
  if (submission.ciPassed === null || submission.ciPassed === undefined) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Submission CI result is required for evaluation',
    );
  }

  if (typeof submission.diff !== 'string') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Submission diff is required for evaluation',
    );
  }

  if (submission.attempt !== 1 && submission.attempt !== 2) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Invalid submission attempt');
  }

  const ticketContent = validateTicketContent(ticket.content);

  // Extract concept review focus lines for code quality evaluation (FR-86, Doc 15 §15.6, TC-119)
  const rawConcepts =
    (ticketContent as unknown as Record<string, unknown>).concepts ??
    (ticket as unknown as Record<string, unknown>).concepts ??
    ((ticket.content as Record<string, unknown>)?.concepts as unknown);

  const conceptReviewFocus: string[] = [];
  if (Array.isArray(rawConcepts)) {
    for (const c of rawConcepts) {
      if (typeof c === 'string') {
        const conceptDef = getConcept(c);
        if (conceptDef?.reviewFocus) {
          conceptReviewFocus.push(conceptDef.reviewFocus);
        }
      }
    }
  }

  // Single source of truth for whether the student's untrusted text looks like instructions to the
  // evaluator. The main code diff and (on attempt 2) the mentor transcript are student-authored and
  // were previously never checked, so an injection in either went undetected (H1, M2). Check them
  // here alongside the evidence so one flag drives the integrity flag and the score decision.
  const rawEvidence = submission.evidence as Record<string, unknown> | undefined;
  let untrustedEvidenceText: string | undefined;
  let suspiciousText = containsSuspiciousInjection(submission.diff);

  if (submission.attempt === 2 && transcript) {
    suspiciousText =
      suspiciousText || transcript.some((msg) => containsSuspiciousInjection(msg.content));
  }

  if (rawEvidence && typeof rawEvidence === 'object') {
    const prTitle = (rawEvidence.prTitle ?? rawEvidence.title) as string | undefined;
    const prDescription = (rawEvidence.prDescription ?? rawEvidence.description ?? rawEvidence.body) as string | undefined;
    const commits = rawEvidence.commits as Array<{ message: string; sha?: string } | string> | undefined;
    const attemptDiff = (rawEvidence.attemptDiff ?? rawEvidence.diffBetweenAttempts) as string | undefined;

    const evidenceResult = formatUntrustedEvidence({
      pr: prTitle || prDescription ? { title: prTitle, description: prDescription } : undefined,
      commits,
      mentorTranscript: submission.attempt === 2 ? (transcript as Array<{ role: string; content: string }>) : undefined,
      attemptDiff: submission.attempt === 2 ? attemptDiff : undefined,
      reviewFeedback: submission.attempt === 2 ? attempt1Feedback : undefined,
    });

    untrustedEvidenceText = evidenceResult.formattedText || undefined;
    suspiciousText = suspiciousText || evidenceResult.suspiciousText;
  }

  const mappedTranscript: MentorTranscriptMessage[] | undefined =
    submission.attempt === 2 && transcript
      ? transcript.map((msg) => ({
          role: msg.role,
          content: msg.content,
        }))
      : undefined;

  return {
    attempt: submission.attempt,
    ticketContent,
    diff: submission.diff,
    ciPassed: submission.ciPassed,
    ...(mappedTranscript ? { transcript: mappedTranscript } : {}),
    ...(untrustedEvidenceText ? { untrustedEvidenceText } : {}),
    ...(conceptReviewFocus.length > 0 ? { conceptReviewFocus } : {}),
    suspiciousText,
  };
}

export async function evaluateSubmission(submissionId: string): Promise<Evaluation> {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: { ticket: true },
  });

  if (!submission) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Submission not found');
  }

  let transcript: MentorMessage[] | undefined;
  let attempt1Feedback: string | null = null;

  if (submission.attempt === 2) {
    transcript = await prisma.mentorMessage.findMany({
      where: { ticketId: submission.ticketId },
      orderBy: { createdAt: 'asc' },
    });

    // Find attempt 1 review feedback for attempt 2 (Doc 15 §15.6)
    const attempt1Submission = await prisma.submission.findFirst({
      where: { ticketId: submission.ticketId, attempt: 1 },
      include: { evaluation: true },
    });
    attempt1Feedback = attempt1Submission?.evaluation?.feedback ?? null;
  }

  assertAiBudget(submission, submission.ticket, transcript);

  const evaluationInput = buildEvaluationInput(
    submission,
    submission.ticket,
    transcript,
    attempt1Feedback,
  );

  const evaluatorOutput = await callEvaluatorModel(evaluationInput);

  if (
    !evaluatorOutput ||
    typeof evaluatorOutput.feedback !== 'string' ||
    evaluatorOutput.feedback.trim().length === 0
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      'Evaluator output missing or empty feedback',
    );
  }

  const feedback = evaluatorOutput.feedback.trim();

  // Extract PR and commits info from submission.evidence for communication scoring (FR-87)
  const rawEvidence = submission.evidence as Record<string, unknown> | undefined;
  const prDescription = (rawEvidence?.prDescription ?? rawEvidence?.description ?? rawEvidence?.body) as string | undefined;
  const commits = rawEvidence?.commits as Array<{ message: string; sha?: string } | string> | undefined;

  const communicationBreakdown = calculateCommunicationScore(
    // The model's communication sub-scores and its student-facing tips arrive as separate fields on
    // the evaluator output; forward both so the tips survive into the persisted breakdown (FR-87).
    { ...(evaluatorOutput.communication ?? {}), tips: evaluatorOutput.tips },
    {
      attempt: submission.attempt as 1 | 2,
      prDescription,
      commits,
      mentorMessageCount: transcript ? transcript.length : 0,
      suspiciousText: evaluationInput.suspiciousText,
    },
  );

  // The student authors the diff, PR text and transcript and can try to steer or break out of the
  // evaluator prompt. When that is detected we never trust the model's numbers for this submission:
  // the integrity flag is recorded (in communicationBreakdown above) and, on the final attempt, the
  // score is withheld and the submission is held for manual review below (H1).
  const injectionDetected = evaluationInput.suspiciousText === true;

  let requirementsMetScore: number | null = null;
  let correctnessTestsScore: number | null = null;
  let codeQualityScore: number | null = null;
  let problemSolvingScore: number | null = null;
  let totalScore: Prisma.Decimal | null = null;

  if (submission.attempt === 2 && !injectionDetected) {
    const rawScores = evaluatorOutput.scores;
    if (!rawScores || typeof rawScores !== 'object') {
      throw new ApiError(
        HTTP_STATUS.BAD_GATEWAY,
        'Evaluator output missing scores object on attempt 2',
      );
    }

    const { requirementsMet, correctnessTests, codeQuality, problemSolving } = rawScores;

    const isValidScore = (val: unknown): val is number =>
      typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 100;

    if (
      !isValidScore(requirementsMet) ||
      !isValidScore(correctnessTests) ||
      !isValidScore(codeQuality) ||
      !isValidScore(problemSolving)
    ) {
      throw new ApiError(
        HTTP_STATUS.BAD_GATEWAY,
        'Evaluator output category scores must be finite numbers between 0 and 100',
      );
    }

    // The communication result fills the 15% category (Doc 15 §15.6, D-P10)
    const hasCommunicationData = Boolean(
      evaluatorOutput.communication ||
      (rawEvidence && (rawEvidence.prTitle || rawEvidence.prDescription || rawEvidence.body || rawEvidence.commits))
    );

    problemSolvingScore = hasCommunicationData
      ? (communicationBreakdown.totalScore ?? Math.round(problemSolving))
      : Math.round(problemSolving);
    requirementsMetScore = Math.round(requirementsMet);
    correctnessTestsScore = Math.round(correctnessTests);
    codeQualityScore = Math.round(codeQuality);

    const weightedTotal = calculateWeightedScore({
      requirementsMet: requirementsMetScore,
      correctnessTests: correctnessTestsScore,
      codeQuality: codeQualityScore,
      problemSolving: problemSolvingScore,
    });

    totalScore = new Prisma.Decimal(weightedTotal.toFixed(2));
  }

  let evaluation: Evaluation;
  try {
    evaluation = await prisma.evaluation.create({
      data: {
        submissionId: submission.id,
        feedback,
        requirementsMetScore,
        correctnessTestsScore,
        codeQualityScore,
        problemSolvingScore,
        totalScore,
        communicationBreakdown: communicationBreakdown as unknown as Prisma.InputJsonValue,
        model: env.GROQ_MODEL,
        promptVersion: EVALUATION_PROMPT_VERSION,
      },
    });
  } catch (err: unknown) {
    if (
      (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') ||
      (err instanceof Error && /unique/i.test(err.message))
    ) {
      const existing = await prisma.evaluation.findUnique({
        where: { submissionId: submission.id },
      });
      if (existing) {
        evaluation = existing;
      } else {
        throw err;
      }
    } else {
      throw err;
    }
  }

  // The evaluation (with its suspicious-text integrity flag and withheld scores) is now persisted so
  // an admin can see it. For a final attempt we then fail the pipeline step so the submission is held
  // for manual review instead of completing: this keeps the ticket out of `done`, so it is neither
  // certifiable nor counted anywhere, rather than auto-passing on the model's untrusted number (H1).
  if (injectionDetected && submission.attempt === 2) {
    throw new ApiError(
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      'This submission was flagged for manual review and was not scored automatically.',
    );
  }

  return evaluation;
}
