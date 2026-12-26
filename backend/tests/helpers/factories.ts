import { randomUUID } from 'node:crypto';

export interface UserFixture {
  id: string;
  email: string;
  passwordHash: string;
  role: string;
  name: string | null;
  emailVerifiedAt: Date | null;
  disabled: boolean;
  termsAcceptedAt: Date | null;
  termsVersion: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type PaymentStatus =
  | 'pending'
  | 'succeeded'
  | 'failed'
  | 'under_review'
  | 'expired'
  | 'rejected';

export type PaymentProvider = 'chapa' | 'manual_cbe' | 'manual_telebirr';

export interface PaymentFixture {
  id: string;
  userId: string;
  subscriptionId: string | null;
  chapaTxRef: string | null;
  provider: PaymentProvider;
  externalRef: string | null;
  intentCode: string | null;
  amount: string;
  currency: string;
  status: PaymentStatus;
  expiresAt: Date | null;
  verifiedAt: Date | null;
  payerName: string | null;
  overpaidBy: string | null;
  reviewedById: string | null;
  reviewedAt: Date | null;
  reviewNote: string | null;
  paidAt: Date | null;
  createdAt: Date;
}

export interface TicketFixture {
  id: string;
  userId: string;
  templateKey: string;
  status: 'assigned' | 'in_progress' | 'submitted_v1' | 'resubmitted' | 'done' | 'abandoned';
  content: Record<string, unknown>;
  branchName: string | null;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
  abandonedAt: Date | null;
}

export interface SubmissionFixture {
  id: string;
  ticketId: string;
  attempt: number;
  status: 'awaiting_ci' | 'evaluating' | 'completed' | 'failed';
  prNumber: number;
  headSha: string;
  diff: string;
  ciPassed: boolean | null;
  ciRunUrl: string | null;
  failureReason: string | null;
  submittedAt: Date;
  updatedAt: Date;
}

export interface EvaluationFixture {
  id: string;
  submissionId: string;
  feedback: string;
  requirementsMetScore: number;
  correctnessTestsScore: number;
  codeQualityScore: number;
  problemSolvingScore: number;
  totalScore: number;
  communication?: {
    mentorQuestions: number;
    prAndCommits: number;
    responseToFeedback: number | null;
    tips: string[];
  };
  createdAt: Date;
}

export interface CertificateFixture {
  id: string;
  userId: string;
  publicId: string;
  displayName: string;
  issuedAt: Date;
  taskCount: number;
  averageScore: string;
  rubricAverages: {
    requirementsMet: number;
    correctnessTests: number;
    codeQuality: number;
    problemSolving: number;
  };
  stacks: string[];
  concepts: string[];
  taskSummaries: Array<{
    templateKey: string;
    title: string;
    tier: number;
    score: number;
  }>;
  policyVersion: number;
  revokedAt: Date | null;
  revokedReason: string | null;
}

/**
 * Creates a standard User fixture.
 */
export function makeUser(overrides: Partial<UserFixture> = {}): UserFixture {
  const id = overrides.id ?? randomUUID();
  return {
    id,
    email: overrides.email ?? `user-${id.slice(0, 8)}@example.com`,
    passwordHash: overrides.passwordHash ?? '$2b$10$fakePasswordHashForUnitTestsOnly...',
    role: overrides.role ?? 'user',
    name: overrides.name ?? 'Test User',
    emailVerifiedAt: overrides.emailVerifiedAt !== undefined ? overrides.emailVerifiedAt : new Date(),
    disabled: overrides.disabled ?? false,
    termsAcceptedAt: overrides.termsAcceptedAt !== undefined ? overrides.termsAcceptedAt : new Date(),
    termsVersion: overrides.termsVersion !== undefined ? overrides.termsVersion : '2026-11-01',
    createdAt: overrides.createdAt ?? new Date(),
    updatedAt: overrides.updatedAt ?? new Date(),
    ...overrides,
  };
}

export function makeVerifiedUser(overrides: Partial<UserFixture> = {}): UserFixture {
  return makeUser({
    emailVerifiedAt: overrides.emailVerifiedAt ?? new Date(),
    ...overrides,
  });
}

export function makeUnverifiedUser(overrides: Partial<UserFixture> = {}): UserFixture {
  return makeUser({
    emailVerifiedAt: null,
    ...overrides,
  });
}

export function makeAdminUser(overrides: Partial<UserFixture> = {}): UserFixture {
  return makeUser({
    role: 'admin',
    ...overrides,
  });
}

export function makeDisabledUser(overrides: Partial<UserFixture> = {}): UserFixture {
  return makeUser({
    disabled: true,
    ...overrides,
  });
}

/**
 * Creates a Payment fixture. Supports Migration B (optional chapaTxRef and new product-phase statuses).
 */
export function makePayment(overrides: Partial<PaymentFixture> = {}): PaymentFixture {
  const id = overrides.id ?? randomUUID();
  const provider = overrides.provider ?? 'manual_cbe';
  return {
    id,
    userId: overrides.userId ?? randomUUID(),
    subscriptionId: overrides.subscriptionId ?? null,
    chapaTxRef: overrides.chapaTxRef ?? (provider === 'chapa' ? `chapa-${id.slice(0, 8)}` : null),
    provider,
    externalRef: overrides.externalRef ?? null,
    intentCode: overrides.intentCode ?? `INT-${id.slice(0, 6).toUpperCase()}`,
    amount: overrides.amount ?? '450.00',
    currency: overrides.currency ?? 'ETB',
    status: overrides.status ?? 'pending',
    expiresAt: overrides.expiresAt ?? new Date(Date.now() + 48 * 3600 * 1000),
    verifiedAt: overrides.verifiedAt ?? null,
    payerName: overrides.payerName ?? null,
    overpaidBy: overrides.overpaidBy ?? null,
    reviewedById: overrides.reviewedById ?? null,
    reviewedAt: overrides.reviewedAt ?? null,
    reviewNote: overrides.reviewNote ?? null,
    paidAt: overrides.paidAt ?? null,
    createdAt: overrides.createdAt ?? new Date(),
    ...overrides,
  };
}

/**
 * Creates a Ticket fixture.
 */
export function makeTicket(overrides: Partial<TicketFixture> = {}): TicketFixture {
  const id = overrides.id ?? randomUUID();
  return {
    id,
    userId: overrides.userId ?? randomUUID(),
    templateKey: overrides.templateKey ?? 'ticket-01',
    status: overrides.status ?? 'assigned',
    content: overrides.content ?? {
      title: 'Implement feature ticket',
      description: 'Test ticket content',
      tier: 1,
    },
    branchName: overrides.branchName ?? `ticket-${id.slice(0, 6)}`,
    createdAt: overrides.createdAt ?? new Date(),
    updatedAt: overrides.updatedAt ?? new Date(),
    completedAt: overrides.completedAt ?? null,
    abandonedAt: overrides.abandonedAt ?? null,
    ...overrides,
  };
}

/**
 * Creates a Submission fixture.
 */
export function makeSubmission(overrides: Partial<SubmissionFixture> = {}): SubmissionFixture {
  const id = overrides.id ?? randomUUID();
  return {
    id,
    ticketId: overrides.ticketId ?? randomUUID(),
    attempt: overrides.attempt ?? 1,
    status: overrides.status ?? 'completed',
    prNumber: overrides.prNumber ?? 1,
    headSha: overrides.headSha ?? 'a1b2c3d4e5f6',
    diff: overrides.diff ?? '--- a/file.ts\n+++ b/file.ts\n@@ -1 +1 @@\n-old\n+new',
    ciPassed: overrides.ciPassed !== undefined ? overrides.ciPassed : true,
    ciRunUrl: overrides.ciRunUrl ?? 'https://ci.example.com/build/1',
    failureReason: overrides.failureReason ?? null,
    submittedAt: overrides.submittedAt ?? new Date(),
    updatedAt: overrides.updatedAt ?? new Date(),
    ...overrides,
  };
}

/**
 * Creates an Evaluation fixture.
 */
export function makeEvaluation(overrides: Partial<EvaluationFixture> = {}): EvaluationFixture {
  const id = overrides.id ?? randomUUID();
  return {
    id,
    submissionId: overrides.submissionId ?? randomUUID(),
    feedback: overrides.feedback ?? 'Good implementation. Meets requirements cleanly.',
    requirementsMetScore: overrides.requirementsMetScore ?? 25,
    correctnessTestsScore: overrides.correctnessTestsScore ?? 25,
    codeQualityScore: overrides.codeQualityScore ?? 25,
    problemSolvingScore: overrides.problemSolvingScore ?? 25,
    totalScore: overrides.totalScore ?? 100,
    communication: overrides.communication ?? {
      mentorQuestions: 80,
      prAndCommits: 75,
      responseToFeedback: null,
      tips: ['Add a test for edge cases'],
    },
    createdAt: overrides.createdAt ?? new Date(),
    ...overrides,
  };
}

/**
 * Creates a Ticket + Submission + Evaluation composite fixture.
 */
export function makeTicketWithEvaluation(
  options: {
    totalScore?: number;
    ticketStatus?: TicketFixture['status'];
    userId?: string;
  } = {},
): {
  ticket: TicketFixture;
  submission: SubmissionFixture;
  evaluation: EvaluationFixture;
} {
  const userId = options.userId ?? randomUUID();
  const ticket = makeTicket({
    userId,
    status: options.ticketStatus ?? 'done',
    completedAt: new Date(),
  });
  const submission = makeSubmission({
    ticketId: ticket.id,
    attempt: 1,
    status: 'completed',
    ciPassed: true,
  });
  const evaluation = makeEvaluation({
    submissionId: submission.id,
    totalScore: options.totalScore ?? 90,
  });

  return { ticket, submission, evaluation };
}

/**
 * Creates a Certificate fixture matching Doc 14 §14.8.
 */
export function makeCertificate(overrides: Partial<CertificateFixture> = {}): CertificateFixture {
  const id = overrides.id ?? randomUUID();
  return {
    id,
    userId: overrides.userId ?? randomUUID(),
    publicId: overrides.publicId ?? 'cert_pub_' + randomUUID().replace(/-/g, '').slice(0, 23),
    displayName: overrides.displayName ?? 'Test Student',
    issuedAt: overrides.issuedAt ?? new Date(),
    taskCount: overrides.taskCount ?? 5,
    averageScore: overrides.averageScore ?? '75.00',
    rubricAverages: overrides.rubricAverages ?? {
      requirementsMet: 75,
      correctnessTests: 75,
      codeQuality: 75,
      problemSolving: 75,
    },
    stacks: overrides.stacks ?? ['react', 'node_express'],
    concepts: overrides.concepts ?? ['state management', 'testing', 'REST API'],
    taskSummaries: overrides.taskSummaries ?? [
      { templateKey: 'ticket-01', title: 'Task 1', tier: 1, score: 75 },
      { templateKey: 'ticket-02', title: 'Task 2', tier: 1, score: 75 },
      { templateKey: 'ticket-03', title: 'Task 3', tier: 2, score: 75 },
      { templateKey: 'ticket-04', title: 'Task 4', tier: 2, score: 75 },
      { templateKey: 'ticket-05', title: 'Task 5', tier: 3, score: 75 },
    ],
    policyVersion: overrides.policyVersion ?? 1,
    revokedAt: overrides.revokedAt ?? null,
    revokedReason: overrides.revokedReason ?? null,
    ...overrides,
  };
}

