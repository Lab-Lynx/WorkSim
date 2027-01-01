import { describe, expect, it } from 'vitest';
import { getBillingView, type BillingViewInput } from '@/lib/billing-view';
import type { Payment, PaymentIntent } from '@/types';

const NOW = Date.parse('2026-12-01T10:00:00.000Z');
const PASS_END = '2026-12-20T10:00:00.000Z';

const intent: PaymentIntent = {
  id: 'i1',
  code: 'WS-1234',
  method: 'cbe',
  amount: '450.00',
  currency: 'ETB',
  status: 'pending',
  expiresAt: '2026-12-01T12:00:00.000Z',
  payee: { name: 'WorkSim', account: '1000' },
};

const underReview = { id: 'p1', status: 'under_review' } as Payment;
const paid = (id: string, status: Payment['status'], createdAt: string) =>
  ({ id, status, createdAt }) as Payment;

const view = (input: Partial<BillingViewInput> = {}) =>
  getBillingView({
    info: { activePassEndsAt: null },
    intent: null,
    subscription: { subscription: null, hasAccess: false },
    emailVerified: true,
    now: NOW,
    ...input,
  });

describe('getBillingView', () => {
  it.each<[string, Partial<BillingViewInput>, string]>([
    ['no pass', {}, 'no_pass'],
    ['unverified email', { emailVerified: false }, 'unverified'],
    ['open intent', { intent }, 'open_intent'],
    ['expired intent', { intent: { ...intent, expiresAt: '2026-12-01T09:59:59.000Z' } }, 'expired_intent'],
    ['verifying', { intent, isVerifying: true }, 'verifying'],
    ['succeeded', { lastResult: 'succeeded' }, 'succeeded'],
    ['under review in this visit', { lastResult: 'under_review' }, 'under_review'],
    ['under review after a reload', { payments: [underReview] }, 'under_review'],
    ['active pass', { info: { activePassEndsAt: PASS_END } }, 'active_pass'],
  ])('%s', (_name, input, kind) => {
    expect(view(input).kind).toBe(kind);
  });

  it('shows an open renewal before the active pass', () => {
    expect(view({ intent, info: { activePassEndsAt: PASS_END } })).toEqual({
      kind: 'open_intent',
      passEndsAt: PASS_END,
      canPay: true,
      rejectedPayment: null,
    });
  });

  it('keeps showing the pass to an unverified user, who cannot renew it', () => {
    expect(view({ emailVerified: false, info: { activePassEndsAt: PASS_END } })).toMatchObject({
      kind: 'active_pass',
      canPay: false,
    });
  });

  it('names the rejected payment, whatever order the list comes in', () => {
    const rejected = paid('p2', 'rejected', '2026-11-30T10:00:00.000Z');
    const payments = [rejected, paid('p1', 'expired', '2026-11-01T10:00:00.000Z')];

    expect(view({ payments })).toMatchObject({ kind: 'rejected', rejectedPayment: rejected });
    expect(view({ payments: [...payments].reverse() })).toMatchObject({
      kind: 'rejected',
      rejectedPayment: rejected,
    });
  });

  it('forgets an older rejection once a later payment went through', () => {
    expect(
      view({
        payments: [
          paid('p1', 'rejected', '2026-11-01T10:00:00.000Z'),
          paid('p2', 'succeeded', '2026-11-30T10:00:00.000Z'),
        ],
      })
    ).toMatchObject({ kind: 'no_pass', rejectedPayment: null });
  });

  it('trusts the server about an active pass, even when this clock is wrong', () => {
    expect(view({ info: { activePassEndsAt: '2020-01-01T00:00:00.000Z' } }).kind).toBe('active_pass');
  });
});
