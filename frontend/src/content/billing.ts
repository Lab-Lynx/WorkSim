import { SUPPORT_EMAIL } from '@/config/app.config';
import type { PaymentMethod } from '@/types';

/** Words of the billing page (Doc 16 §16.6). The price never stands here, it comes from the server. */
export const PAYMENT_METHOD_NAMES: Record<PaymentMethod, string> = {
  cbe: 'CBE',
  telebirr: 'Telebirr',
  mpesa: 'M-PESA',
  dashen: 'Dashen Bank',
  boa: 'Bank of Abyssinia',
  cbebirr: 'CBE Birr',
  awash: 'Awash Bank',
  siinqee: 'Siinqee Bank',
  kaafiebirr: 'Kaafi E-Birr',
};

/**
 * What a user must know before paying with one method. Only the methods whose rule is not the
 * plain one stand here; `paymentMethodNote` writes the plain one for the rest.
 */
const PAYMENT_METHOD_NOTES: Partial<Record<PaymentMethod, string>> = {
  cbe: 'Pay CBE to CBE only — a transfer from another bank cannot be checked automatically. If you paid by USSD, use the FT… code from your CBE SMS as the reference.',
};

export function paymentMethodNote(method: PaymentMethod): string {
  const name = PAYMENT_METHOD_NAMES[method];
  return (
    PAYMENT_METHOD_NOTES[method] ??
    `Pay ${name} to ${name} only — a transfer from another bank or wallet cannot be checked automatically.`
  );
}

export const PLAN_FEATURES = [
  'New tickets every day, up to 3 finished a day',
  'AI mentor with guided hints',
  'Feedback on every submission, and a score on the second one',
  'A certificate you can share when you reach the goal',
] as const;

export const BILLING_STEPS = [
  { id: 'method', label: 'Choose a method' },
  { id: 'send', label: 'Send the exact amount' },
  { id: 'reference', label: 'Paste the reference' },
  { id: 'check', label: 'We check it and start your pass' },
] as const;

export const BILLING_TEXT = {
  verifying: 'Checking your payment. This can take a few seconds.',
  underReview:
    'We could not check this automatically. We will review it by hand and email you.',
  timeout: `We could not finish the check in time. Try again with the same reference. If it does not work, email ${SUPPORT_EMAIL}.`,
  unverified: 'Please verify your email first. Use the link we sent you.',
  noMethods: `Payments are not open right now. Email ${SUPPORT_EMAIL} and we will help you.`,
  rejected: 'A reviewer could not accept this payment.',
  rejectedNext: 'You can send the payment again below, with the same reference. If you think this is wrong, tell us and a person will look at it again.',
} as const;
