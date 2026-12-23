import type { Payment, PaymentInfo, PaymentIntent, SubscriptionStatusResponse } from '@/types';

export type BillingViewKind =
  | 'no_pass'
  | 'unverified'
  | 'open_intent'
  | 'expired_intent'
  | 'verifying'
  | 'succeeded'
  | 'under_review'
  | 'active_pass';

export interface BillingView {
  kind: BillingViewKind;
  /** When the pass ends, or null. */
  passEndsAt: string | null;
  /** False until the email is verified. */
  canPay: boolean;
}

export interface BillingViewInput {
  info: Pick<PaymentInfo, 'activePassEndsAt'> | undefined;
  intent: PaymentIntent | null | undefined;
  subscription: SubscriptionStatusResponse | undefined;
  payments?: Payment[];
  emailVerified: boolean;
  isVerifying?: boolean;
  /** What the server said about the last reference in this visit. */
  lastResult?: 'succeeded' | 'under_review' | null;
  now?: number;
}

/**
 * Chooses what the billing page shows (Doc 16 §16.6). Only the server decides that a payment
 * succeeded or that a pass is active, so this never compares the pass end with the clock.
 */
export function getBillingView({
  info,
  intent,
  subscription,
  payments = [],
  emailVerified,
  isVerifying = false,
  lastResult = null,
  now = Date.now(),
}: BillingViewInput): BillingView {
  const passEndsAt = info?.activePassEndsAt ?? null;
  const view = (kind: BillingViewKind): BillingView => ({
    kind,
    passEndsAt: passEndsAt ?? subscription?.subscription?.currentPeriodEnd ?? null,
    canPay: emailVerified,
  });

  if (isVerifying) return view('verifying');
  if (lastResult === 'succeeded') return view('succeeded');
  if (intent && emailVerified) {
    const expired = intent.expiresAt !== null && Date.parse(intent.expiresAt) <= now;
    return view(expired ? 'expired_intent' : 'open_intent');
  }
  if (lastResult === 'under_review' || payments.some((p) => p.status === 'under_review')) {
    return view('under_review');
  }
  if (passEndsAt) return view('active_pass');
  return view(emailVerified ? 'no_pass' : 'unverified');
}
