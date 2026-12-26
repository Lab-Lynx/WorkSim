import pino from 'pino';
import { env } from '../config/env.js';

const SENSITIVE_KEYS = [
  'password',
  'currentPassword',
  'newPassword',
  'token',
  'accessToken',
  'refreshToken',
  'apiKey',
  'secret',
  'authorization',
  'cookie',
];

// Covers pino-http request/response serializers plus sensitive keys at the top level and one level deep.
export const LOG_REDACT_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'req.headers["x-api-key"]',
  'req.headers["x-chapa-signature"]',
  'req.headers["x-hub-signature-256"]',
  'req.headers["x-job-secret"]',
  'res.headers["set-cookie"]',
  ...SENSITIVE_KEYS,
  ...SENSITIVE_KEYS.map((key) => `*.${key}`),
];

export const LOG_REDACT_CENSOR = '[Redacted]';

/** A query can hold a GitHub login code or an email address, so only the path goes to the logs. */
export const withoutQuery = (req: { url?: string; query?: unknown }) => ({
  ...req,
  url: req.url?.split('?')[0],
  query: undefined,
});

const logger = pino({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  redact: { paths: LOG_REDACT_PATHS, censor: LOG_REDACT_CENSOR },
  transport:
    env.NODE_ENV !== 'production'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        }
      : undefined,
});

export default logger;
