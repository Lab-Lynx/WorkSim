/** Product-phase API shapes. They follow the backend serializers. Money is always a string. */
import type { ISODateString, Payment, Subscription, TicketStatus, UUID } from './index';

/**
 * Every bank or wallet the product can take money through. Which of them a user may actually use
 * comes from the server, never from this list.
 */
export type PaymentMethod =
  'cbe' | 'telebirr' | 'mpesa' | 'dashen' | 'boa' | 'cbebirr' | 'awash' | 'siinqee' | 'kaafiebirr';

/** A bank we check by hand is `manual_<method>`, so the two lists can never drift apart. */
export type PaymentProvider = 'chapa' | `manual_${PaymentMethod}`;

/** Only these can receive a transfer. Chapa collects the money itself, so it is never a payee. */
export type ManualPaymentProvider = Exclude<PaymentProvider, 'chapa'>;

/** How a receiving account is addressed. The server reads it from the bank, nobody sends it. */
export type PayeeAccountKind = 'account' | 'phone';

export interface Payee {
  name: string;
  account: string;
}

/** One account of a method, when a method has more than one. */
export interface PayeeAccount {
  id: UUID;
  label: string;
  holderName: string;
  value: string;
}

/**
 * One receiving account as an admin sees it (EP-P1 to EP-P3). Disabled accounts are part of the
 * list, so an admin can switch one back on. `method` is null for a provider the server no longer
 * knows as a bank.
 */
export interface AdminPayeeAccount {
  id: UUID;
  provider: ManualPaymentProvider;
  method: PaymentMethod | null;
  kind: PayeeAccountKind;
  value: string;
  holderName: string;
  label: string | null;
  enabled: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface PaymentMethodInfo {
  method: PaymentMethod;
  enabled: boolean;
  payee: Payee | null;
  /** The enabled accounts of this method. A server that does not send it has one account. */
  accounts?: PayeeAccount[];
}

/** EP-35 */
export interface PaymentInfo {
  price: string | null;
  currency: string;
  durationDays: number;
  freeTicketsTotal: number;
  freeTicketsUsed: number;
  methods: PaymentMethodInfo[];
  supportEmail: string | null;
  activePassEndsAt: ISODateString | null;
}

/** EP-36 and EP-38 */
export interface PaymentIntent {
  id: UUID;
  code: string | null;
  method: PaymentMethod;
  amount: string;
  currency: string;
  status: string;
  expiresAt: ISODateString | null;
  payee: Payee | null;
}

/** EP-37. The state comes from the HTTP status: 200 is succeeded, 202 is under review. */
export type VerifyPaymentResult =
  | { state: 'succeeded'; payment: Payment; subscription: Subscription }
  | { state: 'under_review'; payment: Payment };

export interface Communication {
  mentorQuestions: number;
  prAndCommits: number;
  responseToFeedback: number | null;
  tips: string[];
}

export type CertificateStatus = 'valid' | 'revoked';

/** EP-51 */
export interface CertificateEligibility {
  eligible: boolean;
  tasksDone: number;
  tasksRequired: number;
  average: string;
  averageRequired: string;
  missing: string[];
  certificate: { publicId: string; status: CertificateStatus } | null;
}

/** EP-52 */
export interface ClaimedCertificate {
  publicId: string;
  displayName: string;
  issuedAt: ISODateString;
  url: string;
}

export interface RubricAverages {
  requirementsMet: number;
  correctnessTests: number;
  codeQuality: number;
  problemSolving: number;
}

/** EP-54 */
export interface PublicCertificate {
  status: CertificateStatus;
  displayName: string;
  issuedAt: ISODateString;
  revokedAt: ISODateString | null;
  taskCount: number;
  averageScore: string;
  rubricAverages: RubricAverages;
  stacks: string[];
  concepts: string[];
  tasks: { title: string; tier: number | null; score: number }[];
  disclaimer: string;
}

/** EP-53 */
export interface MyCertificate extends PublicCertificate {
  url: string;
}

/** Every admin list uses the ID of the last row as the cursor. */
export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

export type MetricError = { error: string };
export type Metric<T> = T | MetricError;

export type FunnelStage =
  | 'registered'
  | 'verified'
  | 'githubConnected'
  | 'repoCreated'
  | 'firstTicket'
  | 'firstScore'
  | 'paid'
  | 'certified';

/** EP-40. Each metric can fail alone. */
export interface AdminOverview {
  range: { from: ISODateString; to: ISODateString };
  funnel: Metric<
    Record<FunnelStage, number> & {
      conversion: Record<Exclude<FunnelStage, 'registered'>, number>;
    }
  >;
  dailySignups: Metric<{ date: string; count: number }[]>;
  passes: Metric<{ active: number; endingIn7Days: number }>;
  revenue: Metric<{ currency: string; total: string; byDay: { date: string; amount: string }[] }>;
  submissions: Metric<{ byStatus: Record<string, number>; processingOver15Min: number }>;
  failureRates: Metric<{ evaluation: number; ci: number; paymentVerification: number }>;
  email: Metric<{ sentToday: number; failedToday: number; softLimit: number }>;
  ai: Metric<{
    byProviderDay: {
      date: string;
      provider: string;
      calls: number;
      failures: number;
      inputTokens: number;
      outputTokens: number;
    }[];
  }>;
  generatedAt: ISODateString;
}

/** EP-41 */
export interface AdminPayment {
  id: UUID;
  user: { id: UUID; name: string | null; email: string };
  provider: PaymentProvider;
  amount: string;
  currency: string;
  status: Payment['status'];
  reference: string | null;
  createdAt: ISODateString;
}

/** Whether the receipt named the account we expected the money in. */
export type ReceiverMatch = 'matched' | 'mismatch' | 'ambiguous' | 'not_checked';

/** One reference the user sent, and what the check made of it. */
export interface AdminPaymentAttempt {
  id: UUID;
  reference: string;
  outcome: string;
  createdAt: ISODateString;
  /** What the receipt said was paid, against the amount we asked for. */
  amountFound: string | null;
  receiverMatch: ReceiverMatch | null;
  paidAt: ISODateString | null;
  providerRef: string | null;
  /** True when this same receipt already paid for something. */
  confirmedBefore: boolean | null;
}

/** The account the money was meant to land in. */
export interface ExpectedPayeeAccount {
  provider: string;
  kind: string;
  value: string;
  holderName: string;
  label: string;
}

/** EP-42 */
export interface AdminPaymentDetail extends AdminPayment {
  intentCode: string | null;
  expiresAt: ISODateString | null;
  paidAt: ISODateString | null;
  verifiedAt: ISODateString | null;
  payerName: string | null;
  overpaidBy: string | null;
  reviewedById: UUID | null;
  /** Only some servers name the reviewer. Fall back to `reviewedById`. */
  reviewedBy?: { id: UUID; name: string | null; email: string } | null;
  reviewedAt: ISODateString | null;
  reviewNote: string | null;
  payeeAccount: ExpectedPayeeAccount | null;
  attempts: AdminPaymentAttempt[];
}

/** EP-45 */
export interface AdminUser {
  id: UUID;
  name: string | null;
  email: string;
  verified: boolean;
  role: string;
  disabled: boolean;
  passEndsAt: ISODateString | null;
  ticketCounts: Record<string, number>;
  certificate: boolean;
}

export interface IntegrityFlag {
  type: string;
  ticketId: UUID;
}

/** EP-46 */
export interface AdminUserDetail extends Omit<AdminUser, 'certificate'> {
  disabledReason: string | null;
  averageScore: string | null;
  tickets: {
    id: UUID;
    templateKey: string;
    status: TicketStatus;
    tier: number | null;
    finalScore: number | null;
  }[];
  payments: AdminPayment[];
  certificate: {
    id: UUID;
    publicId: string;
    issuedAt: ISODateString;
    status: CertificateStatus;
  } | null;
  integrityFlags: IntegrityFlag[];
}

/** EP-50 */
export interface AuditLogEntry {
  id: UUID;
  actor: { id: UUID; name: string | null } | null;
  action: string;
  targetType: string;
  targetId: string;
  note: string | null;
  createdAt: ISODateString;
}

/** EP-57 */
export interface AdminFeedback {
  id: UUID;
  user: { id: UUID; email: string } | null;
  page: string | null;
  message: string;
  createdAt: ISODateString;
}

/** EP-65: a message from the public contact form. The sender may have no account. */
export interface AdminContactMessage {
  id: UUID;
  name: string;
  email: string;
  topic: string;
  message: string;
  /** False when the notice to support never went out. Then this list is the only copy. */
  emailed: boolean;
  createdAt: ISODateString;
}
