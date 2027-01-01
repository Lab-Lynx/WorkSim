import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BillingPage from '@/pages/billing/BillingPage';
import * as client from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { Payment, PaymentInfo, PaymentIntent, User } from '@/types';
import { ok } from '../../helpers/hooks';

const HOUR = 60 * 60 * 1000;
const PASS_END = '2026-12-20T10:00:00.000Z';

const user: User = {
  id: 'u1',
  name: 'Abeba',
  email: 'abeba@example.com',
  role: 'user',
  emailVerifiedAt: '2026-09-01T00:00:00.000Z',
  createdAt: '2026-09-01T00:00:00.000Z',
};
const info: PaymentInfo = {
  price: '450.00',
  currency: 'ETB',
  durationDays: 30,
  freeTicketsTotal: 3,
  freeTicketsUsed: 1,
  methods: [
    { method: 'cbe', enabled: true, payee: null },
    { method: 'telebirr', enabled: false, payee: null },
  ],
  supportEmail: null,
  activePassEndsAt: null,
};
const openIntent = (): PaymentIntent => ({
  id: 'i1',
  code: 'WS-7K2',
  method: 'cbe',
  amount: '450.00',
  currency: 'ETB',
  status: 'open',
  expiresAt: new Date(Date.now() + HOUR).toISOString(),
  payee: { name: 'WorkSim PLC', account: '1000123456789' },
});
const payment: Payment = {
  id: 'p1',
  amount: '450.00',
  currency: 'ETB',
  status: 'under_review',
  provider: 'manual_cbe',
  paidAt: null,
  createdAt: '2026-11-20T10:00:00.000Z',
};

/** The server. Tests change it, and the page has to follow. */
let server: {
  user: User;
  info: PaymentInfo | ApiError;
  intent: PaymentIntent | null;
  payments: Payment[] | ApiError;
  create: () => PaymentIntent;
  verify: () => { statusCode: number; data: unknown };
};
const calls: string[] = [];

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  render(<BillingPage />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>
    ),
  });
}

const orThrow = <T,>(value: T | ApiError): T => {
  if (value instanceof ApiError) throw value;
  return value;
};
const pay = () => screen.findByRole('button', { name: 'Pay with CBE' });
const sendReference = async (reference = 'FT26ABC123') => {
  fireEvent.change(await screen.findByLabelText('Transaction reference'), {
    target: { value: reference },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Verify payment' }));
};

describe('BillingPage', () => {
  beforeEach(() => {
    calls.length = 0;
    server = {
      user,
      info,
      intent: null,
      payments: [],
      create: openIntent,
      verify: () => ({ statusCode: 200, data: {} }),
    };
    vi.spyOn(client, 'apiRequest').mockImplementation((async (method: string, path: string) => {
      calls.push(`${method} ${path}`);
      if (path === '/users/me') return ok({ user: server.user });
      if (path === '/payments/info') return ok(orThrow(server.info));
      if (path === '/payments/intents/current') return ok({ intent: server.intent });
      if (path === '/payments') return ok({ payments: orThrow(server.payments) });
      if (path === '/subscriptions/me') return ok({ subscription: null, hasAccess: false });
      if (path === '/payments/intents') {
        server.intent = server.create();
        return ok({ intent: server.intent }, 201);
      }
      if (path === '/payments/intents/i1/verify') {
        const { statusCode, data } = server.verify();
        return ok(data, statusCode);
      }
      throw new Error(`No answer for ${method} ${path}`);
    }) as never);
  });

  afterEach(() => vi.restoreAllMocks());

  it('shows the price from the server, the free tickets, and only the methods that are open', async () => {
    renderPage();

    expect(await pay()).toBeEnabled();
    expect(screen.getByText('450 ETB')).toBeInTheDocument();
    expect(screen.getByText('You have 2 of 3 free tickets left.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /telebirr/i })).not.toBeInTheDocument();
    expect(await screen.findByText('No payments yet.')).toBeInTheDocument();
  });

  it('does not let a user pay before the email is verified, and says why', async () => {
    server.user = { ...user, emailVerifiedAt: null };
    renderPage();

    expect(await pay()).toBeDisabled();
    expect(screen.getByText(/please verify your email first/i)).toBeInTheDocument();
  });

  it('goes from the method to an active pass', async () => {
    server.verify = () => {
      server.intent = null;
      server.info = { ...info, activePassEndsAt: PASS_END };
      return { statusCode: 200, data: { payment: { ...payment, status: 'succeeded' } } };
    };
    renderPage();
    fireEvent.click(await pay());

    expect(await screen.findByText('1000123456789')).toBeInTheDocument();
    expect(screen.getByText('WS-7K2')).toBeInTheDocument();
    await sendReference();

    expect(await screen.findByText('Your pass is active until 20 Dec 2026.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to dashboard' })).toHaveAttribute(
      'href',
      '/dashboard'
    );
    expect(screen.queryByRole('button', { name: 'Verify payment' })).not.toBeInTheDocument();
  });

  it('says that a person checks the payment when the server is not sure', async () => {
    server.intent = openIntent();
    server.verify = () => {
      server.intent = null;
      server.payments = [payment];
      return { statusCode: 202, data: { payment } };
    };
    renderPage();
    await sendReference();

    expect(await screen.findByText(/we will review it by hand/i)).toBeInTheDocument();
    expect(screen.queryByText(/your pass is active/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /pay with/i })).not.toBeInTheDocument();
  });

  it('leaves a rejected user a reason, a dispute link and the pay buttons', async () => {
    server.payments = [
      { ...payment, status: 'rejected', reviewNote: 'The receipt was for another order.' },
    ];
    renderPage();

    expect(await screen.findByText('The receipt was for another order.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dispute this' })).toHaveAttribute(
      'href',
      '/contact?topic=billing'
    );
    expect(await pay()).toBeEnabled();
  });

  it('puts a wrong reference under the field and keeps what the user typed', async () => {
    server.intent = openIntent();
    server.verify = () => {
      throw new ApiError(422, 'We did not find this receipt.', 'api');
    };
    renderPage();
    await sendReference();

    expect(await screen.findByRole('alert')).toHaveTextContent('We did not find this receipt.');
    const input = screen.getByLabelText('Transaction reference');
    expect(input).toHaveValue('FT26ABC123');
    expect(input).toHaveAccessibleDescription('We did not find this receipt.');
    expect(input).toHaveFocus();
  });

  it('does not say "paid" after a timeout, and asks the server for the real state', async () => {
    server.intent = openIntent();
    server.verify = () => {
      throw new ApiError(0, 'Timeout', 'timeout');
    };
    renderPage();
    await sendReference();

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not finish the check in time/i);
    expect(screen.queryByText(/your pass is active/i)).not.toBeInTheDocument();
    expect(calls.filter((call) => call === 'GET /payments/info')).toHaveLength(2);
  });

  it('explains it when only the server knows that the request expired', async () => {
    server.intent = openIntent();
    server.verify = () => {
      server.intent = null;
      throw new ApiError(409, 'This payment code has expired.', 'api', undefined, 'INTENT_EXPIRED');
    };
    renderPage();
    await sendReference();
    expect(await screen.findByText(/this payment request expired/i)).toBeInTheDocument();
    expect(await pay()).toBeEnabled();
  });

  it('explains an expired request, and offers a new one', async () => {
    server.intent = { ...openIntent(), expiresAt: new Date(Date.now() - 1000).toISOString() };
    renderPage();

    expect(await screen.findByText(/this payment request expired/i)).toBeInTheDocument();
    expect(screen.queryByLabelText('Transaction reference')).not.toBeInTheDocument();
    fireEvent.click(await pay());
    expect(await screen.findByLabelText('Transaction reference')).toBeInTheDocument();
  });

  it('hides the pay buttons during a pass, and never shows them by itself after a renewal', async () => {
    server.info = { ...info, activePassEndsAt: PASS_END };
    server.verify = () => {
      server.intent = null;
      throw new ApiError(0, 'Timeout', 'timeout');
    };
    renderPage();
    const renew = await screen.findByRole('button', { name: 'Renew' });
    expect(screen.queryByRole('button', { name: /pay with/i })).not.toBeInTheDocument();

    fireEvent.click(renew);
    fireEvent.click(await pay());
    await sendReference();

    await waitFor(() =>
      expect(screen.queryByLabelText('Transaction reference')).not.toBeInTheDocument()
    );
    expect(screen.queryByRole('button', { name: /pay with/i })).not.toBeInTheDocument();
  });

  it('shows why a request could not be opened', async () => {
    server.create = () => {
      throw new ApiError(429, 'Slow down', 'api', undefined, 'TOO_MANY_ATTEMPTS');
    };
    renderPage();
    fireEvent.click(await pay());

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many tries.');
    expect(await pay()).toBeEnabled();
  });

  it('keeps the other parts when one part does not load', async () => {
    server.payments = new ApiError(400, 'No', 'api');
    renderPage();

    const history = screen.getByRole('region', { name: 'Payment history' });
    expect(await within(history).findByRole('button', { name: 'Retry payments' })).toBeEnabled();
    expect(await pay()).toBeEnabled();

    server.payments = [payment];
    fireEvent.click(within(history).getByRole('button', { name: 'Retry payments' }));
    expect((await within(history).findAllByText('450 ETB')).length).toBeGreaterThan(0);
  });

  it('offers a retry when the price does not load', async () => {
    server.info = new ApiError(400, 'No', 'api');
    renderPage();
    const retry = await screen.findByRole('button', { name: 'Retry payment' });

    server.info = info;
    fireEvent.click(retry);

    expect(await pay()).toBeEnabled();
  });
});
