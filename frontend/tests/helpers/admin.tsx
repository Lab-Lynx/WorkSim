import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import * as client from '@/lib/api/client';
import type {
  AdminOverview,
  AdminPayeeAccount,
  AdminPayment,
  AdminPaymentDetail,
  AdminUser,
  AdminUserDetail,
} from '@/types';
import { ok } from './hooks';

const time = '2026-11-20T10:00:00.000Z';

export const adminPayment: AdminPayment = {
  id: 'p1',
  user: { id: 'u1', name: 'Abeba', email: 'abeba@example.com' },
  provider: 'manual_cbe',
  amount: '450.00',
  currency: 'ETB',
  status: 'under_review',
  reference: 'FT26ABC123',
  createdAt: time,
};
export const adminPaymentDetail: AdminPaymentDetail = {
  ...adminPayment,
  intentCode: 'WS-7K2',
  expiresAt: time,
  paidAt: null,
  verifiedAt: null,
  payerName: 'ABEBA T',
  overpaidBy: null,
  reviewedById: null,
  reviewedAt: null,
  reviewNote: null,
  payeeAccount: {
    provider: 'manual_cbe',
    kind: 'bank_account',
    value: '1000123456789',
    holderName: 'WorkSim PLC',
    label: 'CBE main',
  },
  attempts: [
    {
      id: 'a1',
      reference: 'FT26ABC123',
      outcome: 'provider_unavailable',
      createdAt: time,
      amountFound: '400.00',
      receiverMatch: 'mismatch',
      paidAt: time,
      providerRef: 'PR-9981',
      confirmedBefore: true,
    },
  ],
};
export const adminPayeeAccount: AdminPayeeAccount = {
  id: 'pa1',
  provider: 'manual_cbe',
  method: 'cbe',
  kind: 'account',
  value: '1000123456789',
  holderName: 'WorkSim PLC',
  label: 'CBE main',
  enabled: true,
  createdAt: time,
  updatedAt: time,
};
export const adminUser: AdminUser = {
  id: 'u1',
  name: 'Abeba',
  email: 'abeba@example.com',
  verified: true,
  role: 'user',
  disabled: false,
  passEndsAt: '2026-12-20T10:00:00.000Z',
  ticketCounts: { done: 4, in_progress: 1 },
  certificate: true,
};
export const adminUserDetail: AdminUserDetail = {
  ...adminUser,
  disabledReason: null,
  averageScore: '78.50',
  tickets: [{ id: 't1', templateKey: 'react-settings', status: 'done', tier: 2, finalScore: 84 }],
  payments: [adminPayment],
  certificate: { id: 'c1', publicId: 'WS-9F3K2L', issuedAt: time, status: 'valid' },
  integrityFlags: [{ type: 'high_score_no_communication', ticketId: 't1' }],
};
export const adminOverview: AdminOverview = {
  range: { from: time, to: time },
  funnel: {
    registered: 100,
    verified: 80,
    githubConnected: 60,
    repoCreated: 50,
    firstTicket: 40,
    firstScore: 30,
    paid: 12,
    certified: 4,
    conversion: {
      verified: 0.8,
      githubConnected: 0.75,
      repoCreated: 0.83,
      firstTicket: 0.8,
      firstScore: 0.75,
      paid: 0.4,
      certified: 0.33,
    },
  },
  dailySignups: [
    { date: '2026-11-19', count: 3 },
    { date: '2026-11-20', count: 0 },
  ],
  passes: { active: 11, endingIn7Days: 2 },
  revenue: { currency: 'ETB', total: '5400.50', byDay: [] },
  submissions: { byStatus: { evaluating: 1, completed: 61 }, processingOver15Min: 5 },
  failureRates: { evaluation: 0.02, ci: 0.31, paymentVerification: 0 },
  email: { sentToday: 179, failedToday: 0, softLimit: 180 },
  ai: { byProviderDay: [] },
  generatedAt: time,
};

type Answer = (options: { query?: Record<string, unknown>; body?: unknown }) => unknown;

/** Shows an admin part with a fake server. Keys look like "GET /admin/users". */
export function renderAdmin(
  ui: ReactNode,
  server: Record<string, Answer> = {},
  { route = '/', path = '*' }: { route?: string; path?: string } = {}
) {
  const api = vi.spyOn(client, 'apiRequest').mockImplementation((async (
    method: string,
    url: string,
    options = {}
  ) => {
    const answer = server[`${method} ${url}`];
    if (!answer) throw new Error(`No answer for ${method} ${url}`);
    return ok(answer(options));
  }) as never);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  const sent = (method: string) => api.mock.calls.filter(([used]) => used === method);
  return { sent };
}
