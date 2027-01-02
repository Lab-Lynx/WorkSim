import { SUPPORT_EMAIL } from '@/config/app.config';
import type { UiErrorAction } from './errors';

/** The codes the backend puts in the error envelope (API_ERROR_CODES in the backend). */
export const ERROR_CODES = {
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  ACCOUNT_DISABLED: 'ACCOUNT_DISABLED',
  ADMIN_ONLY: 'ADMIN_ONLY',
  INTENT_EXPIRED: 'INTENT_EXPIRED',
  INTENT_NOT_OPEN: 'INTENT_NOT_OPEN',
  REFERENCE_ALREADY_USED: 'REFERENCE_ALREADY_USED',
  INVALID_REFERENCE_FORMAT: 'INVALID_REFERENCE_FORMAT',
  TOO_MANY_ATTEMPTS: 'TOO_MANY_ATTEMPTS',
  PROVIDER_DISABLED: 'PROVIDER_DISABLED',
  NOT_ELIGIBLE: 'NOT_ELIGIBLE',
  ALREADY_CERTIFIED: 'ALREADY_CERTIFIED',
  ALREADY_DECIDED: 'ALREADY_DECIDED',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
  INVALID_TERMS_VERSION: 'INVALID_TERMS_VERSION',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export interface ErrorCodeInfo {
  /** Null means: the server's message already says it best, so show that one. */
  message: string | null;
  action: UiErrorAction;
  /** `field` errors belong to the input the user just filled in. */
  target: 'field' | 'banner';
}

export const INVALID_REFERENCE_MESSAGE =
  'Check the reference. It should be 6 to 40 letters and numbers.';
export const INTENT_EXPIRED_MESSAGE = `This payment request expired. Create a new one. If you already paid, keep your reference and email ${SUPPORT_EMAIL}.`;

const INFO: Record<ErrorCode, ErrorCodeInfo> = {
  EMAIL_NOT_VERIFIED: {
    message: 'Please verify your email first. Use the link we sent you.',
    action: 'verify_email',
    target: 'banner',
  },
  ACCOUNT_DISABLED: {
    message: `This account is disabled. Email ${SUPPORT_EMAIL} if you think this is a mistake.`,
    action: 'none',
    target: 'banner',
  },
  ADMIN_ONLY: { message: 'Only admins can do this.', action: 'none', target: 'banner' },
  INTENT_EXPIRED: { message: INTENT_EXPIRED_MESSAGE, action: 'refetch', target: 'banner' },
  INTENT_NOT_OPEN: { message: null, action: 'refetch', target: 'banner' },
  REFERENCE_ALREADY_USED: {
    message: `This reference was already used. If this is a mistake, email ${SUPPORT_EMAIL}.`,
    action: 'none',
    target: 'field',
  },
  INVALID_REFERENCE_FORMAT: {
    message: INVALID_REFERENCE_MESSAGE,
    action: 'none',
    target: 'field',
  },
  TOO_MANY_ATTEMPTS: {
    message: 'Too many tries. Please wait and try again.',
    action: 'none',
    target: 'banner',
  },
  PROVIDER_DISABLED: { message: null, action: 'refetch', target: 'banner' },
  NOT_ELIGIBLE: { message: null, action: 'refetch', target: 'banner' },
  ALREADY_CERTIFIED: {
    message: 'You already have a certificate.',
    action: 'refetch',
    target: 'banner',
  },
  ALREADY_DECIDED: { message: null, action: 'refetch', target: 'banner' },
  // The server names the thing that is already there, so its message beats anything written here.
  ALREADY_EXISTS: { message: null, action: 'none', target: 'field' },
  INVALID_TERMS_VERSION: {
    message: 'The Terms changed. Reload the page and read the new version.',
    action: 'none',
    target: 'banner',
  },
};

export function getErrorCodeInfo(code: string | undefined): ErrorCodeInfo | undefined {
  return code !== undefined && Object.hasOwn(INFO, code) ? INFO[code as ErrorCode] : undefined;
}
