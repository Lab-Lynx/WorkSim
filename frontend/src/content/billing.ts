import { SUPPORT_EMAIL } from '@/config/app.config';
import type { PaymentMethod } from '@/types';

/** Words of the billing page (Doc 16 §16.6). The price never stands here, it comes from the server. */
export const PAYMENT_METHOD_NAMES: Record<PaymentMethod, string> = {
  cbe: 'CBE',
  telebirr: 'Telebirr',
};

export const PLAN_FEATURES = [
  'Up to 3 tickets a day; tickets repeat once you finish a track',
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
} as const;
