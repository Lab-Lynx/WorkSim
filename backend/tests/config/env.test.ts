import { beforeAll, describe, expect, it } from 'vitest';

let loadEnv: typeof import('../../src/config/env.js').loadEnv;

const requiredEnvironment = {
  DATABASE_URL: 'postgresql://localhost/worksim',
  // Token secrets must be >= 32 chars and differ from each other (H2/H4).
  ACCESS_TOKEN_SECRET: 'access-token-secret-0123456789abcdef',
  REFRESH_TOKEN_SECRET: 'refresh-token-secret-0123456789abcdef',
  CHAPA_SECRET_KEY: 'chapa-secret',
  CHAPA_WEBHOOK_SECRET: 'chapa-webhook-secret',
  CHAPA_RETURN_URL: 'https://example.com/payment/return',
  GITHUB_CLIENT_ID: 'github-client-id',
  GITHUB_CLIENT_SECRET: 'github-client-secret',
  GITHUB_CALLBACK_URL: 'https://example.com/auth/github/callback',
  GITHUB_TOKEN_ENCRYPTION_KEY: 'github-token-encryption-key-0123456789',
  GITHUB_WEBHOOK_SECRET: 'github-webhook-secret',
  GEMINI_API_KEY: 'gemini-key',
  GROQ_API_KEY: 'groq-key',
  CLIENT_URL: 'https://example.com',
};

describe('loadEnv', () => {
  beforeAll(async () => {
    Object.assign(process.env, requiredEnvironment);
    ({ loadEnv } = await import('../../src/config/env.js'));
  });

  it('starts without the keys for sign-in with Google and GitHub, and reads them when set', () => {
    expect(loadEnv(requiredEnvironment).GOOGLE_SIGNIN_CLIENT_ID).toBeUndefined();
    const keys = {
      GOOGLE_SIGNIN_CLIENT_ID: 'a',
      GOOGLE_SIGNIN_CLIENT_SECRET: 'b',
      GITHUB_SIGNIN_CLIENT_ID: 'c',
      GITHUB_SIGNIN_CLIENT_SECRET: 'd',
    };
    expect(loadEnv({ ...requiredEnvironment, ...keys })).toMatchObject(keys);
  });

  it('loads required provider configuration and typed boundary values', () => {
    const result = loadEnv({
      ...requiredEnvironment,
      CHAPA_PRICE: '100',
      CHAPA_CURRENCY: 'ETB',
      GITHUB_REQUESTED_SCOPE: 'write:repo_hook',
      GEMINI_MODEL: 'pending-gemini-model',
      GROQ_MODEL: 'pending-groq-model',
      MENTOR_MESSAGE_MAX_CHARS: '1200',
      MENTOR_MESSAGES_PER_TICKET: '20',
      MENTOR_MESSAGE_WINDOW_MS: '86400000',
      VERIFICATION_TOKEN_EXPIRES_IN: '24h',
      PASSWORD_RESET_TOKEN_EXPIRES_IN: '1h',
      SUBMISSION_CI_TIMEOUT_MS: '600000',
      SUBMISSION_EVALUATOR_TIMEOUT_MS: '600000',
      AI_REQUEST_TIMEOUT_MS: '30000',
      BRANCH_NAME_PREFIX: 'ticket/',
      PASS_PRICE_ETB: '450',
      PASS_DURATION_DAYS: '30',
      PAYMENT_INTENT_TTL_HOURS: '48',
      PAYMENT_VERIFY_MAX_PER_HOUR: '5',
      PAYMENT_VERIFY_MAX_PER_DAY: '20',
      PAYMENT_CBE_ACCOUNT_NUMBER: '1000123456789',
      PAYMENT_CBE_ACCOUNT_NAME: 'WorkSim PLC',
      PAYMENT_TELEBIRR_NUMBER: '0911223344',
      PAYMENT_TELEBIRR_NAME: 'WorkSim PLC',
      VERIFY_ET_API_KEY: 'verify-et-key',
      VERIFY_ET_BASE_URL: 'https://verify.et',
      VERIFY_ET_TIMEOUT_MS: '8000',
      PAYMENT_CHAPA_ENABLED: 'true',
      PAYMENT_VERIFIER: 'verify_et',
      EMAIL_PROVIDER: 'mailjet',
      MAILJET_API_KEY: 'mailjet-key',
      MAILJET_API_SECRET: 'mailjet-secret',
      EMAIL_FROM_ADDRESS: 'no-reply@worksim.et',
      EMAIL_FROM_NAME: 'WorkSim',
      EMAIL_DAILY_SOFT_LIMIT: '180',
      RENEWAL_REMINDER_DAYS: '7',
      JOB_SECRET: 'a_very_secret_job_secret_12345',
      CERT_MIN_TASKS: '5',
      CERT_MIN_AVERAGE: '60',
      ADMIN_METRICS_CACHE_SECONDS: '15',
      SUPPORT_EMAIL: 'support@worksim.et',
      TERMS_VERSION: '2026-11-01',
    });

    expect(result.CHAPA_PRICE).toBe(100);
    expect(result.MENTOR_MESSAGES_PER_TICKET).toBe(20);
    expect(result.SUBMISSION_CI_TIMEOUT_MS).toBe(600000);
    expect(result.GITHUB_REQUESTED_SCOPE).toBe('write:repo_hook');
    expect(result.BRANCH_NAME_PREFIX).toBe('ticket/');
    expect(result.DIFF_MAX_BYTES).toBe(1_048_576);
    expect(result.AI_TICKET_MAX_INPUT_BYTES).toBe(2_000_000);

    // Product-phase settings
    expect(result.PASS_PRICE_ETB).toBe(450);
    expect(result.PASS_DURATION_DAYS).toBe(30);
    expect(result.PAYMENT_INTENT_TTL_HOURS).toBe(48);
    expect(result.PAYMENT_VERIFY_MAX_PER_HOUR).toBe(5);
    expect(result.PAYMENT_VERIFY_MAX_PER_DAY).toBe(20);
    expect(result.PAYMENT_CBE_ACCOUNT_NUMBER).toBe('1000123456789');
    expect(result.PAYMENT_CBE_ACCOUNT_NAME).toBe('WorkSim PLC');
    expect(result.PAYMENT_TELEBIRR_NUMBER).toBe('0911223344');
    expect(result.PAYMENT_TELEBIRR_NAME).toBe('WorkSim PLC');
    expect(result.VERIFY_ET_API_KEY).toBe('verify-et-key');
    expect(result.VERIFY_ET_BASE_URL).toBe('https://verify.et');
    expect(result.VERIFY_ET_TIMEOUT_MS).toBe(8000);
    expect(result.PAYMENT_CHAPA_ENABLED).toBe(true);
    expect(result.PAYMENT_VERIFIER).toBe('verify_et');
    expect(result.EMAIL_PROVIDER).toBe('mailjet');
    expect(result.MAILJET_API_KEY).toBe('mailjet-key');
    expect(result.MAILJET_API_SECRET).toBe('mailjet-secret');
    expect(result.EMAIL_FROM_ADDRESS).toBe('no-reply@worksim.et');
    expect(result.EMAIL_FROM_NAME).toBe('WorkSim');
    expect(result.EMAIL_DAILY_SOFT_LIMIT).toBe(180);
    expect(result.RENEWAL_REMINDER_DAYS).toBe(7);
    expect(result.JOB_SECRET).toBe('a_very_secret_job_secret_12345');
    expect(result.CERT_MIN_TASKS).toBe(5);
    expect(result.CERT_MIN_AVERAGE).toBe(60);
    expect(result.CERT_MIN_TIER1).toBe(2);
    expect(result.CERT_MIN_TIER2).toBe(3);
    expect(result.CERT_MIN_TIER3).toBe(3);
    expect(result.ADMIN_METRICS_CACHE_SECONDS).toBe(15);
    expect(result.SUPPORT_EMAIL).toBe('support@worksim.et');
    expect(result.TERMS_VERSION).toBe('2026-11-01');
  });

  it('TC-03: The settings schema loads with no GUEST_* values and uninvented defaults for price/accounts', () => {
    const result = loadEnv({
      ...requiredEnvironment,
      GUEST_LOGIN_EMAIL: 'guest@example.com',
      GUEST_LOGIN_PASSWORD: 'password123',
    });

    // GUEST_* must not exist on parsed result
    expect((result as Record<string, unknown>).GUEST_LOGIN_EMAIL).toBeUndefined();
    expect((result as Record<string, unknown>).GUEST_LOGIN_PASSWORD).toBeUndefined();

    // Price and accounts must remain unset (no invented defaults)
    expect(result.PASS_PRICE_ETB).toBeUndefined();
    expect(result.PAYMENT_CBE_ACCOUNT_NUMBER).toBeUndefined();
    expect(result.PAYMENT_TELEBIRR_NUMBER).toBeUndefined();

    // Default values for standard knobs
    expect(result.PAYMENT_INTENT_TTL_HOURS).toBe(48);
    expect(result.PAYMENT_VERIFY_MAX_PER_HOUR).toBe(5);
    expect(result.PAYMENT_VERIFY_MAX_PER_DAY).toBe(20);
    expect(result.PAYMENT_CHAPA_ENABLED).toBe(false);
    expect(result.PAYMENT_VERIFIER).toBe('verify_et');
    expect(result.EMAIL_PROVIDER).toBe('mailjet');
    expect(result.TERMS_VERSION).toBe('2026-11-01');
  });

  it('determines payment method enablement accurately', async () => {
    const { isPaymentMethodEnabled } = await import('../../src/config/env.js');

    const disabledEnv = loadEnv(requiredEnvironment);
    expect(isPaymentMethodEnabled(disabledEnv, 'cbe')).toBe(false);
    expect(isPaymentMethodEnabled(disabledEnv, 'telebirr')).toBe(false);
    expect(isPaymentMethodEnabled(disabledEnv, 'chapa')).toBe(false);

    const enabledEnv = loadEnv({
      ...requiredEnvironment,
      PAYMENT_CBE_ACCOUNT_NUMBER: '1000123',
      PAYMENT_CBE_ACCOUNT_NAME: 'WorkSim PLC',
      PAYMENT_TELEBIRR_NUMBER: '0911223344',
      PAYMENT_TELEBIRR_NAME: 'WorkSim PLC',
      PAYMENT_CHAPA_ENABLED: 'true',
    });
    expect(isPaymentMethodEnabled(enabledEnv, 'cbe')).toBe(true);
    expect(isPaymentMethodEnabled(enabledEnv, 'telebirr')).toBe(true);
    expect(isPaymentMethodEnabled(enabledEnv, 'chapa')).toBe(true);
  });

  it('fails fast in production when required secrets are missing', () => {
    // Missing JOB_SECRET in production
    expect(() =>
      loadEnv({
        ...requiredEnvironment,
        NODE_ENV: 'production',
      }),
    ).toThrow(/JOB_SECRET/);

    // Missing Mailjet credentials in production when EMAIL_PROVIDER is mailjet
    expect(() =>
      loadEnv({
        ...requiredEnvironment,
        NODE_ENV: 'production',
        JOB_SECRET: 'some-job-secret-at-least-16-chars',
        EMAIL_PROVIDER: 'mailjet',
      }),
    ).toThrow(/MAILJET_/);

    // Missing Verify.ET API key in production when PAYMENT_VERIFIER is verify_et
    expect(() =>
      loadEnv({
        ...requiredEnvironment,
        NODE_ENV: 'production',
        JOB_SECRET: 'some-job-secret-at-least-16-chars',
        EMAIL_PROVIDER: 'resend',
        RESEND_API_KEY: 'resend-key',
        PAYMENT_VERIFIER: 'verify_et',
      }),
    ).toThrow(/VERIFY_ET_API_KEY/);

    // Missing GLM API key in production when the evaluator provider is glm
    expect(() =>
      loadEnv({
        ...requiredEnvironment,
        NODE_ENV: 'production',
        JOB_SECRET: 'some-job-secret-at-least-16-chars',
        EMAIL_PROVIDER: 'resend',
        RESEND_API_KEY: 'resend-key',
        VERIFY_ET_API_KEY: 'verify-et-key',
        AI_EVALUATOR_PROVIDER: 'glm',
      }),
    ).toThrow(/GLM_API_KEY/);

    // With the GLM key present, the glm provider boots.
    expect(
      loadEnv({
        ...requiredEnvironment,
        NODE_ENV: 'production',
        JOB_SECRET: 'some-job-secret-at-least-16-chars',
        EMAIL_PROVIDER: 'resend',
        RESEND_API_KEY: 'resend-key',
        VERIFY_ET_API_KEY: 'verify-et-key',
        AI_EVALUATOR_PROVIDER: 'glm',
        GLM_API_KEY: 'glm-key',
      }).AI_EVALUATOR_PROVIDER,
    ).toBe('glm');

    // The rotation fallback slot alone is enough (the evaluator reads either key).
    expect(
      loadEnv({
        ...requiredEnvironment,
        NODE_ENV: 'production',
        JOB_SECRET: 'some-job-secret-at-least-16-chars',
        EMAIL_PROVIDER: 'resend',
        RESEND_API_KEY: 'resend-key',
        VERIFY_ET_API_KEY: 'verify-et-key',
        AI_EVALUATOR_PROVIDER: 'glm',
        GLM_API_KEY_2: 'glm-key-2',
      }).AI_EVALUATOR_PROVIDER,
    ).toBe('glm');

    // Missing Resend API key in production when EMAIL_PROVIDER is resend
    expect(() =>
      loadEnv({
        ...requiredEnvironment,
        NODE_ENV: 'production',
        JOB_SECRET: 'some-job-secret-at-least-16-chars',
        EMAIL_PROVIDER: 'resend',
        VERIFY_ET_API_KEY: 'verify-et-key',
      }),
    ).toThrow(/RESEND_API_KEY/);
  });

  it('defaults SMTP to a secure port and reads the settings when they are set', () => {
    const defaults = loadEnv({ ...requiredEnvironment, EMAIL_PROVIDER: 'smtp' });
    expect(defaults.EMAIL_PROVIDER).toBe('smtp');
    expect(defaults.SMTP_PORT).toBe(465);
    expect(defaults.SMTP_SECURE).toBe(true);
    expect(defaults.SMTP_HOST).toBeUndefined();

    const gmail = loadEnv({
      ...requiredEnvironment,
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.gmail.com',
      SMTP_USER: 'sender@gmail.com',
      SMTP_PASS: 'abcd efgh ijkl mnop',
    });
    expect(gmail.SMTP_HOST).toBe('smtp.gmail.com');
    expect(gmail.SMTP_USER).toBe('sender@gmail.com');
    expect(gmail.SMTP_PASS).toBe('abcd efgh ijkl mnop');

    const starttls = loadEnv({
      ...requiredEnvironment,
      EMAIL_PROVIDER: 'smtp',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
    });
    expect(starttls.SMTP_PORT).toBe(587);
    expect(starttls.SMTP_SECURE).toBe(false);
  });

  it('refuses to start in production when EMAIL_PROVIDER is smtp without host, user and password', () => {
    const production = {
      ...requiredEnvironment,
      NODE_ENV: 'production',
      JOB_SECRET: 'some-job-secret-at-least-16-chars',
      PAYMENT_VERIFIER: 'manual_only',
      EMAIL_PROVIDER: 'smtp',
    };

    expect(() => loadEnv(production)).toThrow(/SMTP_HOST/);
    expect(() => loadEnv(production)).toThrow(/SMTP_USER/);
    expect(() => loadEnv(production)).toThrow(/SMTP_PASS/);

    expect(() =>
      loadEnv({
        ...production,
        SMTP_HOST: 'smtp.gmail.com',
        SMTP_USER: 'sender@gmail.com',
        SMTP_PASS: 'abcd efgh ijkl mnop',
      }),
    ).not.toThrow();
  });

  it('keeps unresolved product values configurable and pending', () => {
    const result = loadEnv(requiredEnvironment);

    expect(result.CHAPA_PRICE).toBeUndefined();
    expect(result.MENTOR_MESSAGE_MAX_CHARS).toBe(4_000);
    expect(result.MENTOR_MESSAGES_PER_TICKET).toBe(20);
    expect(result.MENTOR_MESSAGE_WINDOW_MS).toBe(86_400_000);
    expect(result.SUBMISSION_CI_TIMEOUT_MS).toBe(1_800_000);
  });

  it('fails when a required secret or URL is missing or invalid', () => {
    for (const key of [
      'CHAPA_SECRET_KEY',
      'GITHUB_CLIENT_SECRET',
      'GITHUB_WEBHOOK_SECRET',
      'GEMINI_API_KEY',
    ]) {
      const environment = { ...requiredEnvironment };
      delete environment[key as keyof typeof environment];

      expect(() => loadEnv(environment)).toThrow(/Invalid environment variables/);
    }

    expect(() => loadEnv({ ...requiredEnvironment, CHAPA_RETURN_URL: 'not-a-url' })).toThrow(
      /Invalid environment variables/,
    );
  });

  it('H4: rejects a token secret shorter than 32 characters so a weak secret cannot ship', () => {
    expect(() =>
      loadEnv({ ...requiredEnvironment, ACCESS_TOKEN_SECRET: 'too-short-secret' }),
    ).toThrow(/ACCESS_TOKEN_SECRET/);

    expect(() =>
      loadEnv({ ...requiredEnvironment, REFRESH_TOKEN_SECRET: 'too-short-secret' }),
    ).toThrow(/REFRESH_TOKEN_SECRET/);
  });

  it('H2: refuses to start when the access and refresh secrets are identical', () => {
    const shared = 'the-same-secret-used-for-both-0123456789';
    expect(() =>
      loadEnv({
        ...requiredEnvironment,
        ACCESS_TOKEN_SECRET: shared,
        REFRESH_TOKEN_SECRET: shared,
      }),
    ).toThrow(/REFRESH_TOKEN_SECRET/);
  });

  it('H4: requires GITHUB_TOKEN_ENCRYPTION_KEY to be at least 32 characters', () => {
    expect(() =>
      loadEnv({ ...requiredEnvironment, GITHUB_TOKEN_ENCRYPTION_KEY: 'short-key' }),
    ).toThrow(/GITHUB_TOKEN_ENCRYPTION_KEY/);
  });

  it('L9: BCRYPT_SALT_ROUNDS defaults to 12', () => {
    expect(loadEnv(requiredEnvironment).BCRYPT_SALT_ROUNDS).toBe('12');
  });
});
