/** Product-phase API shapes. They follow the backend serializers. Money is always a string. */
import type { ISODateString, Payment, Subscription, TicketStatus, UUID } from './index';

export type PaymentMethod = 'cbe' | 'telebirr';
export type PaymentProvider = 'chapa' | 'manual_cbe' | 'manual_telebirr';

export interface Payee {
  name: string;
  account: string;
}

export interface PaymentMethodInfo {
  method: PaymentMethod;
  enabled: boolean;
  payee: Payee | null;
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

/** EP-42 */
export interface AdminPaymentDetail extends AdminPayment {
  intentCode: string | null;
  expiresAt: ISODateString | null;
  paidAt: ISODateString | null;
  verifiedAt: ISODateString | null;
  payerName: string | null;
  overpaidBy: string | null;
  reviewedById: UUID | null;
  reviewedAt: ISODateString | null;
  reviewNote: string | null;
  attempts: { id: UUID; reference: string; outcome: string; createdAt: ISODateString }[];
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
