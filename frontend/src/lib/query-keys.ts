import type { SubmissionAttempt } from '@/types';

export const queryKeys = {
  me: ['me'] as const,
  signInProviders: ['sign-in-providers'] as const,
  subscription: ['subscription'] as const,
  payments: ['payments'] as const,
  paymentInfo: ['payment-info'] as const,
  currentIntent: ['payment-intent', 'current'] as const,
  certificateEligibility: ['certificate', 'eligibility'] as const,
  myCertificate: ['certificate', 'me'] as const,
  publicCertificate: (publicId: string) => ['public-certificate', publicId] as const,
  githubConnection: ['github-connection'] as const,
  currentTicket: ['ticket', 'current'] as const,
  profile: ['profile'] as const,
  submissions: ['submissions'] as const,
  ticket: (id: string) => ['ticket', id] as const,
  mentor: (id: string) => ['mentor', id] as const,
  submission: (id: string, attempt: SubmissionAttempt, includeDiff: boolean) =>
    ['submission', id, attempt, includeDiff] as const,
  admin: {
    overview: (range: { from?: string; to?: string } = {}) =>
      ['admin', 'overview', range] as const,
    /** Matches the list for every filter. */
    paymentLists: ['admin', 'payments'] as const,
    payments: (status: string) => ['admin', 'payments', status] as const,
    payment: (id: string) => ['admin', 'payment', id] as const,
    payeeAccounts: ['admin', 'payee-accounts'] as const,
    userLists: ['admin', 'users'] as const,
    users: (q: string) => ['admin', 'users', q] as const,
    user: (id: string) => ['admin', 'user', id] as const,
    auditLogs: ['admin', 'audit-log'] as const,
    auditLog: (action: string) => ['admin', 'audit-log', action] as const,
    feedback: ['admin', 'feedback'] as const,
    contactMessages: ['admin', 'contact-messages'] as const,
  },
};
