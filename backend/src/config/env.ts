import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

export class EnvironmentConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EnvironmentConfigurationError';
    Object.setPrototypeOf(this, EnvironmentConfigurationError.prototype);
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  // How many proxies of the host stand in front of the app. Too low: all users share one IP address
  // and one rate limit. Too high: a user can send a false IP address.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
  PORT: z.string().default('3000'),
  DATABASE_URL: z.string(),

  // Access token — short-lived, sent on every request via cookie.
  // A weak or empty secret lets an attacker forge a login token for any user,
  // so the server must refuse to start without a strong one (>= 32 chars).
  ACCESS_TOKEN_SECRET: z.string().min(32, 'ACCESS_TOKEN_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_EXPIRES_IN: z.string().default('15m'),

  // Refresh token — long-lived, only sent to /api/v1/auth/*, tracked in
  // the DB (hashed) so it can be revoked on logout or reuse detection.
  REFRESH_TOKEN_SECRET: z.string().min(32, 'REFRESH_TOKEN_SECRET must be at least 32 characters'),
  REFRESH_TOKEN_EXPIRES_IN: z.string().default('30d'),

  BCRYPT_SALT_ROUNDS: z.string().default('12'),

  // The frontend's origin. Required for CORS + cookies to work at all:
  // credentials:true CORS cannot pair with a wildcard "*" origin, and the
  // browser needs an exact origin to trust for cross-site cookies.
  CLIENT_URL: z.string().url(),

  CHAPA_SECRET_KEY: z.string().min(1),
  CHAPA_WEBHOOK_SECRET: z.string().min(1),
  CHAPA_RETURN_URL: z.string().url(),
  // Pending team decision: price and currency are intentionally configurable.
  CHAPA_PRICE: z.coerce.number().positive().optional(),
  CHAPA_CURRENCY: z.string().min(3).optional(),

  GITHUB_CLIENT_ID: z.string().min(1),
  GITHUB_CLIENT_SECRET: z.string().min(1),
  GITHUB_CALLBACK_URL: z.string().url(),
  // Key for AES-256-GCM encryption of stored GitHub tokens. Must be long
  // enough for the cipher the key is derived for (>= 32 chars).
  GITHUB_TOKEN_ENCRYPTION_KEY: z
    .string()
    .min(32, 'GITHUB_TOKEN_ENCRYPTION_KEY must be at least 32 characters'),
  GITHUB_REQUESTED_SCOPE: z.string().min(1).default('repo,write:repo_hook'),
  GITHUB_WEBHOOK_SECRET: z.string().min(1),

  // Sign-in with Google and GitHub. Without both keys of a provider, its button is hidden.
  // The GitHub keys are from a second OAuth App, not the one above that asks for repositories.
  GOOGLE_SIGNIN_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_SIGNIN_CLIENT_SECRET: z.string().min(1).optional(),
  GITHUB_SIGNIN_CLIENT_ID: z.string().min(1).optional(),
  GITHUB_SIGNIN_CLIENT_SECRET: z.string().min(1).optional(),

  GEMINI_API_KEY: z.string().min(1),
  GROQ_API_KEY: z.string().min(1),
  // Optional fallback keys, tried in order when the previous key is rate limited or rejected.
  // Mentor and ticket-generation keys are tried before the shared GEMINI_API_KEY pair.
  GEMINI_API_KEY_2: z.string().optional(),
  GEMINI_MENTOR_API_KEY: z.string().optional(),
  GEMINI_MENTOR_API_KEY_2: z.string().optional(),
  GEMINI_TICKET_API_KEY: z.string().optional(),
  GEMINI_TICKET_API_KEY_2: z.string().optional(),
  GROQ_API_KEY_2: z.string().optional(),
  // Pending team decision: provider model names remain deployment-configurable.
  GEMINI_MODEL: z.string().min(1).default('gemini-2.5-flash'),
  GROQ_MODEL: z.string().min(1).default('openai/gpt-oss-120b'),
  GEMINI_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.2),
  GROQ_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.2),
  GEMINI_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  GROQ_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),

  // Which OpenAI-compatible provider the code evaluator uses. 'glm' (Zhipu) has a much larger
  // context window than Groq's free tier, which avoids the 413 token-cap rejections.
  AI_EVALUATOR_PROVIDER: z.enum(['groq', 'glm']).default('groq'),
  GLM_API_KEY: z.string().optional(),
  GLM_API_KEY_2: z.string().optional(),
  GLM_MODEL: z.string().min(1).default('glm-4.5-flash'),
  GLM_BASE_URL: z.string().url().default('https://api.z.ai/api/paas/v4/chat/completions'),

  MENTOR_MESSAGE_MAX_CHARS: z.coerce.number().int().positive().default(4_000),
  MENTOR_MESSAGES_PER_TICKET: z.coerce.number().int().positive().default(20),
  MENTOR_MESSAGE_WINDOW_MS: z.coerce.number().int().positive().default(86_400_000),
  VERIFICATION_TOKEN_EXPIRES_IN: z.string().min(1).optional(),
  PASSWORD_RESET_TOKEN_EXPIRES_IN: z.string().min(1).optional(),
  /** A submission that waits longer than this for CI or feedback fails, so the user can retry. */
  SUBMISSION_CI_TIMEOUT_MS: z.coerce.number().int().positive().default(1_800_000),
  SUBMISSION_EVALUATOR_TIMEOUT_MS: z.coerce.number().int().positive().optional(),
  DIFF_MAX_BYTES: z.coerce.number().int().positive().default(1_048_576),
  AI_TICKET_MAX_INPUT_BYTES: z.coerce.number().int().positive().default(2_000_000),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().optional(),
  DEFAULT_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  DEFAULT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  REGISTRATION_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(3_600_000),
  REGISTRATION_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  COST_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  COST_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  MENTOR_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  // Used when EMAIL_PROVIDER=resend. Provider settings are in the product-phase block below.
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).default('WorkSim <onboarding@resend.dev>'),

  // Product-Phase Settings (Doc 14 §14.5)
  // Unset price / accounts must not get invented defaults.
  PASS_PRICE_ETB: z.coerce.number().positive().optional(),
  PASS_DURATION_DAYS: z.coerce.number().int().positive().default(30),
  PAYMENT_INTENT_TTL_HOURS: z.coerce.number().int().positive().default(48),
  PAYMENT_VERIFY_MAX_PER_HOUR: z.coerce.number().int().positive().default(5),
  PAYMENT_VERIFY_MAX_PER_DAY: z.coerce.number().int().positive().default(20),
  PAYMENT_CBE_ACCOUNT_NUMBER: z.string().min(1).optional(),
  PAYMENT_CBE_ACCOUNT_NAME: z.string().min(1).optional(),
  PAYMENT_TELEBIRR_NUMBER: z.string().min(1).optional(),
  PAYMENT_TELEBIRR_NAME: z.string().min(1).optional(),
  VERIFY_ET_API_KEY: z.string().min(1).optional(),
  VERIFY_ET_BASE_URL: z.string().url().optional(),
  VERIFY_ET_TIMEOUT_MS: z.coerce.number().int().positive().default(8_000),
  /** Let Verify.ET work out the bank from the reference instead of sending the one we chose. */
  VERIFY_ET_UNIVERSAL_ROUTER: z
    .preprocess((val) => val === true || val === 'true', z.boolean())
    .default(false),
  PAYMENT_CHAPA_ENABLED: z
    .preprocess((val) => val === true || val === 'true', z.boolean())
    .default(false),
  PAYMENT_VERIFIER: z.enum(['verify_et', 'manual_only']).default('verify_et'),
  EMAIL_PROVIDER: z.enum(['mailjet', 'resend', 'smtp', 'console']).default('mailjet'),
  MAILJET_API_KEY: z.string().min(1).optional(),
  MAILJET_API_SECRET: z.string().min(1).optional(),
  // Used when EMAIL_PROVIDER=smtp. Any SMTP server, including a plain Gmail account
  // (smtp.gmail.com:465, SMTP_PASS is a Gmail App Password, not the account password).
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_SECURE: z.preprocess((val) => val === true || val === 'true', z.boolean()).default(true),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  EMAIL_FROM_ADDRESS: z.string().email().default('no-reply@worksim.dev'),
  EMAIL_FROM_NAME: z.string().min(1).default('WorkSim'),
  EMAIL_DAILY_SOFT_LIMIT: z.coerce.number().int().positive().default(180),
  RENEWAL_REMINDER_DAYS: z.coerce.number().int().positive().default(7),
  JOB_SECRET: z.string().min(1).optional(),
  CERT_MIN_TASKS: z.coerce.number().int().positive().default(10),
  CERT_MIN_AVERAGE: z.coerce.number().int().positive().default(70),
  // Minimum unique tasks per tier for a certificate (FR-90). Floors sum to 8; CERT_MIN_TASKS tops
  // it up to 10 with any tiers. Set a tier floor to 0 to drop its requirement.
  CERT_MIN_TIER1: z.coerce.number().int().nonnegative().default(2),
  CERT_MIN_TIER2: z.coerce.number().int().nonnegative().default(3),
  CERT_MIN_TIER3: z.coerce.number().int().nonnegative().default(3),
  ADMIN_METRICS_CACHE_SECONDS: z.coerce.number().int().positive().default(15),
  SUPPORT_EMAIL: z.string().email().optional(),
  TERMS_VERSION: z.string().min(1).default('2026-11-01'),

  // Pending team decision: branch naming convention remains configurable.
  BRANCH_NAME_PREFIX: z.string().min(1).optional(),

  // Error tracking. Leave unset to disable Sentry entirely.
  SENTRY_DSN: z.string().url().optional(),
  SENTRY_ENVIRONMENT: z.string().min(1).optional(),
  SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0),
  // Bearer token required to scrape /metrics. Leave unset to keep /metrics disabled (404).
  METRICS_TOKEN: z.string().min(16).optional(),

  // Only needed if frontend and backend share a parent domain in production
  // (e.g. api.example.com / app.example.com) and you want the cookie valid
  // across both. Leave unset for fully separate domains or local dev.
  COOKIE_DOMAIN: z.string().optional(),
  })
  // The access and refresh secrets protect different token classes; reusing one
  // value for both collapses that separation, so the server must refuse to boot.
  .superRefine((data, ctx) => {
    if (data.ACCESS_TOKEN_SECRET === data.REFRESH_TOKEN_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['REFRESH_TOKEN_SECRET'],
        message: 'REFRESH_TOKEN_SECRET must differ from ACCESS_TOKEN_SECRET',
      });
    }
  });

export type Environment = z.infer<typeof envSchema>;

/**
 * Checks whether a payment method is enabled.
 * A payment method is enabled only when its account settings are filled (used by EP-35).
 */
export function isPaymentMethodEnabled(
  envConfig: Environment,
  method: 'cbe' | 'telebirr' | 'chapa',
): boolean {
  if (method === 'cbe') {
    return Boolean(envConfig.PAYMENT_CBE_ACCOUNT_NUMBER && envConfig.PAYMENT_CBE_ACCOUNT_NAME);
  }
  if (method === 'telebirr') {
    return Boolean(envConfig.PAYMENT_TELEBIRR_NUMBER && envConfig.PAYMENT_TELEBIRR_NAME);
  }
  if (method === 'chapa') {
    return Boolean(envConfig.PAYMENT_CHAPA_ENABLED && envConfig.CHAPA_SECRET_KEY);
  }
  return false;
}

export function loadEnv(source: Record<string, unknown>): Environment {
  const parsed = envSchema.safeParse(source);

  if (!parsed.success) {
    const fields = Object.keys(parsed.error.flatten().fieldErrors).join(', ');
    throw new EnvironmentConfigurationError(`Invalid environment variables: ${fields}`);
  }

  const data = parsed.data;

  // Mark secrets as secret: never logged, fail fast if missing in production
  if (data.NODE_ENV === 'production') {
    const missing: string[] = [];
    if (!data.JOB_SECRET) {
      missing.push('JOB_SECRET');
    }
    if (data.EMAIL_PROVIDER === 'mailjet') {
      if (!data.MAILJET_API_KEY) missing.push('MAILJET_API_KEY');
      if (!data.MAILJET_API_SECRET) missing.push('MAILJET_API_SECRET');
    }
    if (data.EMAIL_PROVIDER === 'smtp') {
      if (!data.SMTP_HOST) missing.push('SMTP_HOST');
      if (!data.SMTP_USER) missing.push('SMTP_USER');
      if (!data.SMTP_PASS) missing.push('SMTP_PASS');
    }
    if (data.EMAIL_PROVIDER === 'resend' && !data.RESEND_API_KEY) {
      missing.push('RESEND_API_KEY');
    }
    if (data.PAYMENT_VERIFIER === 'verify_et' && !data.VERIFY_ET_API_KEY) {
      missing.push('VERIFY_ET_API_KEY');
    }
    // The code evaluator cannot call Z.ai without a key, so choosing the glm provider without one
    // is a misconfiguration the server must refuse before it starts. It accepts either slot
    // (GLM_API_KEY_2 is the rotation fallback the evaluator also reads), and a blank value is not a
    // key, so match what the evaluator actually requires: at least one non-empty key.
    if (
      data.AI_EVALUATOR_PROVIDER === 'glm' &&
      ![data.GLM_API_KEY, data.GLM_API_KEY_2].some((key) => key && key.trim().length > 0)
    ) {
      missing.push('GLM_API_KEY');
    }

    if (missing.length > 0) {
      throw new EnvironmentConfigurationError(
        `Invalid environment variables: Missing production secrets: ${missing.join(', ')}`,
      );
    }
  }

  return data;
}

// Throwing here makes the server fail before it starts listening, without exposing values.
export const env = loadEnv(process.env);
