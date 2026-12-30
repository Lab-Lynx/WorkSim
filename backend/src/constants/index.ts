/** Tickets a user may be assigned before a paid subscription is required. */
export const FREE_TICKET_LIMIT = 3;

/**
 * Password length policy, shared by every flow that sets a password (register,
 * reset, change). One source of truth so the minimum cannot drift between flows.
 */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 72;
export const PASSWORD_MIN_MESSAGE = `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
export const PASSWORD_MAX_MESSAGE = `Password must be at most ${PASSWORD_MAX_LENGTH} characters`;

/** Requests wait for the email provider, so a slow provider must not hold them. */
export const EMAIL_TIMEOUT_MS = 10 * 1000;

/** FR-58 */
export const VERIFICATION_EMAIL_WAIT_MS = 60 * 1000;
export const VERIFICATION_EMAILS_PER_DAY = 5;

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  PAYMENT_REQUIRED: 402,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  GONE: 410,
  UNPROCESSABLE_ENTITY: 422,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  TOO_MANY_REQUESTS: 429,
  PAYLOAD_TOO_LARGE: 413,
} as const;
