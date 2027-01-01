import type { Communication, PaymentProvider } from './api';

export type * from './api';

export type ISODateString = string;
export type UUID = string;

export interface ApiEnvelope<T> {
  statusCode: number;
  success: boolean;
  message: string;
  data: T;
  errors?: unknown;
  /** Set by newer endpoints, for example EMAIL_NOT_VERIFIED. */
  code?: string;
}

export interface ApiResult<T> {
  data: T;
  message: string;
  statusCode: number;
}

export type ApiResponse<T> = ApiEnvelope<T>;

export interface User {
  id: UUID;
  name: string;
  email: string;
  role: string;
  emailVerifiedAt: ISODateString | null;
  createdAt: ISODateString;
  termsAcceptedAt?: ISODateString | null;
  termsVersion?: string | null;
}

export type SubscriptionStatus = 'active' | 'past_due' | 'canceled';

export interface Subscription {
  id: UUID;
  status: SubscriptionStatus;
  currentPeriodEnd: ISODateString;
  canceledAt: ISODateString | null;
}

export interface FreeTicketUsage {
  limit: number;
  used: number;
  remaining: number;
}

export interface SubscriptionStatusResponse {
  subscription: Subscription | null;
  hasAccess: boolean;
  freeTickets?: FreeTicketUsage;
}

export type PaymentStatus = 
  'pending' | 'succeeded' | 'failed' | 'under_review' | 'rejected' | 'expired';

export interface Payment {
  id: UUID;
  amount: string;
  currency: string;
  status: PaymentStatus;
  provider?: PaymentProvider;
  paidAt: ISODateString | null;
  createdAt: ISODateString;
  /** Why a reviewer rejected it, when the server sends a note. */
  reviewNote?: string | null;
}

export type StarterTemplate = 'react' | 'node_express' | 'django';

export interface Repo {
  fullName: string;
  starterTemplate: StarterTemplate;
  defaultBranch: string;
}

export interface GitHubConnectionSummary {
  connected: boolean;
  githubLogin: string | null;
  /** The oldest repository. */
  repo: Repo | null;
  /** One for each track, the oldest first. Read it with `userRepos`. */
  repos?: Repo[];
}

export type TicketStatus =
  'assigned' | 'in_progress' | 'submitted_v1' | 'resubmitted' | 'done' | 'abandoned';

export interface Ticket {
  id: UUID;
  status: TicketStatus;
  templateKey: string;
  title: string;
  scenario: string;
  category: string;
  difficulty: string;
  touchedFiles: string[];
  acceptanceCriteria: string[];
  testChecklist: string[];
  /** Empty for tickets made before the concept catalog. */
  tier?: 1 | 2 | 3 | null;
  concepts?: string[];
  whyItMatters?: string | null;
  branchName: string;
  repo: {
    fullName: string;
    defaultBranch: string;
  };
  createdAt: ISODateString;
  completedAt: ISODateString | null;
  abandonedAt: ISODateString | null;
}

export type SubmissionAttempt = 1 | 2;
export type SubmissionStatus = 'awaiting_ci' | 'evaluating' | 'completed' | 'failed';

export interface EvaluationScores {
  requirementsMet: number;
  correctnessTests: number;
  codeQuality: number;
  problemSolving: number;
  total: number;
}

export interface Evaluation {
  feedback: string;
  scores: EvaluationScores | null;
  communication?: Communication | null;
  createdAt: ISODateString;
}

export interface Submission {
  id: UUID;
  attempt: SubmissionAttempt;
  status: SubmissionStatus;
  prNumber: number;
  prUrl: string;
  headSha: string;
  ciPassed: boolean | null;
  ciRunUrl: string | null;
  failureReason: string | null;
  submittedAt: ISODateString;
  evaluation: Evaluation | null;
  diff?: string;
}

export interface SubmissionListItem extends Submission {
  ticket: {
    id: UUID;
    title: string;
    category: string;
    branchName: string | null;
  };
  baseBranch: string | null;
}

export interface TicketWithSubmissions {
  ticket: Ticket;
  submissions: Submission[];
}

export interface AbandonResult {
  abandonedTicketId: UUID;
  newTicket: Ticket | null;
}

export type MentorMessageRole = 'user' | 'mentor';

export interface MentorMessage {
  id: UUID;
  role: MentorMessageRole;
  content: string;
  createdAt: ISODateString;
}

export interface ProfileItem {
  ticketId: UUID;
  title: string;
  category: string;
  difficulty: string;
  completedAt: ISODateString;
  evaluation: Evaluation;
}

export interface LoginCredentials {
  email: string;
  password: string;
}
