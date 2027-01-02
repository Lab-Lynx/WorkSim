import type {
  PaymentMethod,
  PayeeAccountKind,
  PaymentProvider,
  PaymentStatus,
  ReceiverMatch,
} from '@/types';

export const PROVIDER_LABELS: Record<PaymentProvider, string> = {
  chapa: 'Chapa',
  manual_cbe: 'CBE',
  manual_telebirr: 'Telebirr',
  manual_mpesa: 'M-PESA',
  manual_dashen: 'Dashen Bank',
  manual_boa: 'Bank of Abyssinia',
  manual_cbebirr: 'CBE Birr',
  manual_awash: 'Awash Bank',
  manual_siinqee: 'Siinqee Bank',
  manual_kaafiebirr: 'Kaafi E-Birr',
};

/** The provider of an account the server names. An unknown one reads as itself, never as a crash. */
export const providerLabel = (provider: string): string =>
  PROVIDER_LABELS[provider as PaymentProvider] ?? provider;

export const PAYEE_KIND_LABELS: Record<PayeeAccountKind, string> = {
  account: 'Account number',
  phone: 'Phone number',
};

/**
 * Which of the two each bank is. The server decides this from the provider and never takes it from
 * the browser, so this map only tells an admin what to type. Every bank must stand here, so a new
 * one cannot quietly get the wrong hint.
 */
export const PAYEE_KIND_BY_METHOD: Record<PaymentMethod, PayeeAccountKind> = {
  cbe: 'account',
  telebirr: 'phone',
  mpesa: 'phone',
  dashen: 'account',
  boa: 'account',
  cbebirr: 'phone',
  awash: 'account',
  siinqee: 'account',
  kaafiebirr: 'phone',
};

export const RECEIVER_MATCH_LABELS: Record<ReceiverMatch, string> = {
  matched: 'Matched',
  mismatch: 'Did not match',
  ambiguous: 'Could not tell',
  not_checked: 'Not checked',
};

/** The order of the filter. Payments that wait for a person come first. */
export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  under_review: 'Under review',
  succeeded: 'Succeeded',
  pending: 'Pending',
  rejected: 'Rejected',
  expired: 'Expired',
  failed: 'Failed',
};

export const ATTEMPT_LABELS: Record<string, string> = {
  verified: 'Correct',
  not_found: 'Receipt not found',
  amount_too_low: 'Amount too low',
  wrong_receiver: 'Wrong account',
  too_early: 'Paid before the request',
  already_claimed: 'Reference already used',
  provider_unavailable: 'Checking service did not answer',
};

export const FLAG_LABELS: Record<string, string> = {
  high_score_no_communication: 'High score, but no questions and no pull request text',
  suspicious_text: 'The code has text that tries to talk to the AI reviewer',
};

export const AUDIT_LABELS: Record<string, string> = {
  'payment.approve': 'Approved a payment',
  'payment.reject': 'Rejected a payment',
  'user.disable': 'Disabled a user',
  'user.enable': 'Enabled a user',
  'certificate.revoke': 'Revoked a certificate',
  'admin.grant': 'Made a user admin',
};
