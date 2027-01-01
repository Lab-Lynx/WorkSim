import type { Payment, PaymentInfo, PaymentIntent, SubscriptionStatusResponse } from '@/types';

export type BillingViewKind =
  | 'no_pass'
  | 'unverified'
  | 'open_intent'
  | 'expired_intent'
  | 'verifying'
  | 'succeeded'
  | 'under_review'
  | 'rejected'
  | 'active_pass';

export interface BillingView {
  kind: BillingViewKind;
  /** When the pass ends, or null. */
  passEndsAt: string | null;
  /** False until the email is verified. */
  canPay: boolean;
  /** The payment a reviewer turned down, so the page can say why. Only set on `rejected`. */
  rejectedPayment: Payment | null;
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
  const view = (kind: BillingViewKind, rejectedPayment: Payment | null = null): BillingView => ({
    kind,
    passEndsAt: passEndsAt ?? subscription?.subscription?.currentPeriodEnd ?? null,
    canPay: emailVerified,
    rejectedPayment,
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
  // A rejection is never a dead end: say so, and keep the pay buttons under it.
  const latest = newest(payments);
  if (emailVerified && latest?.status === 'rejected') return view('rejected', latest);
  return view(emailVerified ? 'no_pass' : 'unverified');
}

/** The payment made last. The list can come in any order, so the dates decide. */
function newest(payments: Payment[]): Payment | null {
  return payments.reduce<Payment | null>(
    (latest, payment) =>
      latest === null || Date.parse(payment.createdAt) > Date.parse(latest.createdAt)
        ? payment
        : latest,
    null
  );
}
