/**
 * Transactional email boundary (Doc 7 §7.2.10, Doc 8 §8.4, Doc 9 §9.2.3, FR-05–FR-08, FR-22).
 *
 * DESIGN DECISION (Recorded per Ticket BE-006):
 * 1. Template Library:
 *    - Pure TypeScript template modules (src/emails/verification, password-reset, payment).
 *    - Renders both rich, accessible HTML and clean plain-text fallback.
 *    - Zero external templating dependencies (no handlebars, ejs, or react-email needed in Node backend).
 *    - Full compile-time type safety with zero runtime asset/path bundling issues in Node ESM.
 * 2. Email Provider:
 *    - Decoupled `EmailProvider` interface (`emailProvider = { send(payload) }`).
 *    - Fully mockable and injectable via `setEmailProvider` or `emailProvider.send` spying in tests.
 *    - Production/staging transports connect via the provider boundary without changing domain callers.
 *    - Automated test suites mock the provider to ensure zero real network calls or test flakiness.
 *
 * PRIVACY & SECURITY RULES:
 * - Raw tokens may only appear inside the intended URLs ({CLIENT_URL}/verify-email?token=…, {CLIENT_URL}/reset-password?token=…).
 * - Raw tokens must NEVER be logged or persisted in plaintext.
 * - No sensitive payment data, Chapa secrets, or card details are ever logged or sent.
 * - Provider errors are propagated so callers can manage state/retry policies (e.g. registration non-blocking, renewal jobs).
 */

import { env } from '../config/env.js';
import logger from '../utils/logger.js';
import { sendResendEmail } from '../integrations/resend.js';
import { sendMailjetEmail } from '../integrations/mailjet.js';
import { sendSmtpEmail } from '../integrations/smtp.js';
import { recordEmailLog, type EmailType } from './email-log.service.js';
import { renderVerificationEmail } from '../emails/verification/verification-email.js';
import { renderPasswordResetEmail } from '../emails/password-reset/password-reset-email.js';
import { renderPaymentFailedEmail } from '../emails/payment/payment-failed-email.js';
import { renderRenewalReminderEmail } from '../emails/payment/renewal-reminder-email.js';
import {
  renderPaymentResultEmail,
  type PaymentResultStatus,
} from '../emails/payment/payment-result-email.js';

import { renderContactEmail, type ContactEmailProps } from '../emails/contact/contact-email.js';

export type { PaymentResultStatus };

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
  name?: string;
  type?: EmailType;
  userId?: string | null;
  /** Where an answer goes. Without it, answers go to the sender address. */
  replyTo?: string;
}

/** `delivered: false` means the provider refused the email but did not throw. */
export interface EmailSendResult {
  delivered: boolean;
}

export interface EmailProvider {
  send(payload: EmailPayload): Promise<void | EmailSendResult>;
}

/**
 * Pluggable email provider instance.
 * Dispatches via Mailjet, Resend, SMTP, or Console based on EMAIL_PROVIDER.
 * Defaults to logging dispatch in development/test/console.
 */
export const emailProvider: EmailProvider = {
  send: async (payload: EmailPayload): Promise<void | EmailSendResult> => {
    const emailType: EmailType = payload.type ?? 'verification';

    if (env.EMAIL_PROVIDER === 'mailjet') {
      if (env.MAILJET_API_KEY && env.MAILJET_API_SECRET) {
        const result = await sendMailjetEmail(payload, {
          apiKey: env.MAILJET_API_KEY,
          apiSecret: env.MAILJET_API_SECRET,
          fromEmail: env.EMAIL_FROM_ADDRESS,
          fromName: env.EMAIL_FROM_NAME,
        });
        await recordEmailLog({
          userId: payload.userId,
          type: emailType,
          provider: 'mailjet',
          status: result.success ? 'sent' : 'failed',
          providerMessageId: result.messageId,
          errorCode: result.errorCode,
        });
        return { delivered: result.success };
      }
      if (env.NODE_ENV === 'production') {
        logger.warn(
          { subject: payload.subject },
          'MAILJET_API_KEY / MAILJET_API_SECRET not set, Mailjet email not delivered',
        );
      }
      await recordEmailLog({
        userId: payload.userId,
        type: emailType,
        provider: 'mailjet',
        status: 'failed',
        errorCode: 'MISSING_CREDENTIALS',
      });
      return { delivered: false };
    } else if (env.EMAIL_PROVIDER === 'smtp') {
      if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
        const result = await sendSmtpEmail(payload, {
          host: env.SMTP_HOST,
          port: env.SMTP_PORT,
          secure: env.SMTP_SECURE,
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
          fromEmail: env.EMAIL_FROM_ADDRESS,
          fromName: env.EMAIL_FROM_NAME,
        });
        await recordEmailLog({
          userId: payload.userId,
          type: emailType,
          provider: 'smtp',
          status: result.success ? 'sent' : 'failed',
          providerMessageId: result.messageId,
          errorCode: result.errorCode,
        });
        return { delivered: result.success };
      }
      if (env.NODE_ENV === 'production') {
        logger.warn(
          { subject: payload.subject },
          'SMTP_HOST / SMTP_USER / SMTP_PASS not set, SMTP email not delivered',
        );
      }
      await recordEmailLog({
        userId: payload.userId,
        type: emailType,
        provider: 'smtp',
        status: 'failed',
        errorCode: 'MISSING_CREDENTIALS',
      });
      return { delivered: false };
    } else if (env.EMAIL_PROVIDER === 'resend') {
      if (env.RESEND_API_KEY) {
        try {
          await sendResendEmail(payload, { apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM });
          await recordEmailLog({
            userId: payload.userId,
            type: emailType,
            provider: 'resend',
            status: 'sent',
          });
          return;
        } catch (err) {
          await recordEmailLog({
            userId: payload.userId,
            type: emailType,
            provider: 'resend',
            status: 'failed',
            errorCode: err instanceof Error ? err.name : 'RESEND_ERROR',
          });
          throw err;
        }
      }
      if (env.NODE_ENV === 'production') {
        logger.warn(
          { subject: payload.subject },
          'RESEND_API_KEY is not set, so this email was not delivered',
        );
      }
      await recordEmailLog({
        userId: payload.userId,
        type: emailType,
        provider: 'resend',
        status: 'failed',
        errorCode: 'MISSING_API_KEY',
      });
      return { delivered: false };
    }

    logger.debug({ to: payload.to, subject: payload.subject }, 'Email logged by console provider');
    await recordEmailLog({
      userId: payload.userId,
      type: emailType,
      provider: 'console',
      status: 'sent',
    });

    if (env.NODE_ENV === 'development') {
      const linkMatch = payload.text.match(/https?:\/\/[^\s]+/);
      if (linkMatch) {
        // eslint-disable-next-line no-console
        console.log(`\n📧 [DEV EMAIL] To: ${payload.to}\n🔗 Action Link: ${linkMatch[0]}\n`);
      }
    }
  },
};

export const setEmailProvider = (newProvider: EmailProvider): void => {
  emailProvider.send = newProvider.send;
};

/** For accounts without a real address. The name `.invalid` can never exist (RFC 2606). */
export const NO_MAIL_DOMAIN = 'replaced.invalid';

/** A refused email is an error for every caller, also when the provider itself did not throw. */
const deliver = async (payload: EmailPayload): Promise<void> => {
  if (payload.to.endsWith(`@${NO_MAIL_DOMAIN}`)) return;
  const result = await emailProvider.send(payload);
  if (result?.delivered === false) throw new Error('The email provider did not deliver the email');
};

/**
 * Send the email verification link to a user.
 * Doc 8 §8.4 / Doc 9 §9.2.3 / FR-05, FR-06.
 */
export const sendVerificationEmail = async (to: string, token: string): Promise<void> => {
  const baseUrl = env.CLIENT_URL.replace(/\/+$/, '');
  const verificationUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`;

  const rendered = renderVerificationEmail({ verificationUrl });

  try {
    await deliver({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      type: 'verification',
    });
    logger.info({ to, kind: 'verification' }, 'Verification email dispatched');
  } catch (error) {
    logger.error({ to, kind: 'verification', err: error }, 'Failed to dispatch verification email');
    throw error;
  }
};

/**
 * Send the password reset link to a user.
 * Doc 8 §8.4 / Doc 9 §9.2.3 / FR-07, FR-08.
 */
export const sendPasswordResetEmail = async (to: string, token: string): Promise<void> => {
  const baseUrl = env.CLIENT_URL.replace(/\/+$/, '');
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;

  const rendered = renderPasswordResetEmail({ resetUrl });

  try {
    await deliver({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      type: 'password_reset',
    });
    logger.info({ to, kind: 'password_reset' }, 'Password reset email dispatched');
  } catch (error) {
    logger.error({ to, kind: 'password_reset', err: error }, 'Failed to dispatch password reset email');
    throw error;
  }
};

/**
 * Send a notification when a recurring subscription payment fails.
 * Doc 8 §8.4 / Doc 9 §9.2.3 / FR-22.
 */
export const sendPaymentFailureEmail = async (
  to: string,
  currentPeriodEnd: Date,
): Promise<void> => {
  const rendered = renderPaymentFailedEmail({ currentPeriodEnd });

  try {
    await deliver({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      type: 'payment_result',
    });
    logger.info({ to, kind: 'payment_failure' }, 'Payment failure email dispatched');
  } catch (error) {
    logger.error({ to, kind: 'payment_failure', err: error }, 'Failed to dispatch payment failure email');
    throw error;
  }
};

/**
 * Remind a user that their pass ends soon. The pass does not renew by itself (D-P04).
 * Doc 14 §14.8 EP-56 / FR-72.
 */
export const sendRenewalReminderEmail = async (
  to: string,
  currentPeriodEnd: Date,
  options: { userId?: string; daysRemaining?: number } = {},
): Promise<void> => {
  const baseUrl = env.CLIENT_URL.replace(/\/+$/, '');
  const billingUrl = `${baseUrl}/billing`;
  const rendered = renderRenewalReminderEmail({
    currentPeriodEnd,
    billingUrl,
    daysRemaining: options.daysRemaining ?? env.RENEWAL_REMINDER_DAYS,
  });

  try {
    await deliver({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      type: 'renewal_reminder',
      userId: options.userId,
    });
    logger.info({ to, kind: 'renewal_reminder' }, 'Renewal reminder email dispatched');
  } catch (error) {
    logger.error({ to, kind: 'renewal_reminder', err: error }, 'Failed to dispatch renewal reminder email');
    throw error;
  }
};

export interface SendPaymentResultEmailOptions {
  to: string;
  status: PaymentResultStatus;
  reason?: string;
  passDurationDays?: number;
  userId?: string | null;
}

/**
 * Send a notification when a payment result is determined (started, approved, rejected, under review).
 * Doc 14 §14.2 / FR-66, FR-70, FR-72 / TC-26.
 */
export const sendPaymentResultEmail = async ({
  to,
  status,
  reason,
  passDurationDays,
  userId,
}: SendPaymentResultEmailOptions): Promise<void> => {
  const baseUrl = env.CLIENT_URL.replace(/\/+$/, '');
  const billingUrl = `${baseUrl}/billing`;

  const rendered = renderPaymentResultEmail({
    status,
    reason,
    passDurationDays,
    billingUrl,
    supportEmail: env.SUPPORT_EMAIL,
  });

  try {
    await deliver({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      type: 'payment_result',
      userId,
    });
    logger.info({ to, status, kind: 'payment_result' }, 'Payment result email dispatched');
  } catch (error) {
    logger.error({ to, status, kind: 'payment_result', err: error }, 'Failed to dispatch payment result email');
    throw error;
  }
};

/** Tells the support team about a message from the contact form (EP-65). Throws when it fails. */
export const sendContactEmail = async (to: string, message: ContactEmailProps): Promise<void> => {
  await deliver({ to, ...renderContactEmail(message), type: 'other', replyTo: message.email });
  logger.info({ kind: 'contact' }, 'Contact email dispatched');
};
