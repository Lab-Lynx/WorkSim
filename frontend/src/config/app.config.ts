export const API_BASE_PATH = '/api/v1';

/** The same address as SUPPORT_EMAIL in the backend. */
export const SUPPORT_EMAIL = 'worksim.support@gmail.com';

export const REQUEST_TIMEOUT_DEFAULT_MS = 30_000;
export const REQUEST_TIMEOUT_LONG_MS = 60_000;

export const CHECKOUT_POLL_INTERVAL_MS = 2_000;
export const CHECKOUT_POLL_MAX_MS = 60_000;

/** The server waits up to 8 seconds for the bank. After this the page shows an error or the review state. */
export const PAYMENT_VERIFY_MAX_WAIT_MS = 10_000;
export const PAYMENT_INFO_STALE_TIME_MS = 300_000;
export const INTENT_COUNTDOWN_TICK_MS = 1_000;
export const ADMIN_OVERVIEW_REFRESH_MS = 30_000;

/** Used only until GET /payments/info answers. The server's freeTicketsTotal always wins. */
export const FREE_TICKETS_TOTAL_FALLBACK = 3;

/** Must match TERMS_VERSION in the backend. */
export const TERMS_VERSION = '2026-11-01';

export const SUBMISSION_POLL_FAST_MS = 3_000;
export const SUBMISSION_POLL_SLOW_MS = 10_000;
export const SUBMISSION_POLL_SLOW_AFTER_MS = 120_000;
export const SUBMISSION_POLL_STOP_AFTER_MS = 600_000;

export const RESEND_COOLDOWN_MS = 60_000;

export const TICKET_DONE_SYNC_INTERVAL_MS = 2_000;
export const TICKET_DONE_SYNC_MAX_ATTEMPTS = 3;

export const ME_STALE_TIME_MS = 300_000;
export const COPY_FEEDBACK_MS = 2_000;

export const MENTOR_MESSAGE_MAX_CHARS: number | null = null;
