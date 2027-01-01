import { createTransport, type SendMailOptions, type Transporter } from 'nodemailer';

import { EMAIL_TIMEOUT_MS } from '../constants/index.js';
import logger from '../utils/logger.js';
import type { EmailPayload } from '../services/email.service.js';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromEmail: string;
  fromName: string;
}

export interface SmtpSendResult {
  success: boolean;
  messageId?: string;
  errorCode?: string;
  errorMessage?: string;
}

/**
 * One transport per set of connection settings, reused across sends.
 * The key rebuilds the transport when a setting changes, so a reconfigured
 * server never keeps sending through the transport built for the old one.
 */
let cachedTransport: { key: string; transport: Transporter } | null = null;

const transportKey = (config: SmtpConfig): string =>
  `${config.host}:${config.port}:${config.secure}:${config.user}`;

function getTransport(config: SmtpConfig): Transporter {
  const key = transportKey(config);
  if (cachedTransport?.key === key) return cachedTransport.transport;

  const transport = createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
    // Same budget the other providers get, split across the three stages an SMTP
    // conversation can stall in.
    connectionTimeout: EMAIL_TIMEOUT_MS,
    greetingTimeout: EMAIL_TIMEOUT_MS,
    socketTimeout: EMAIL_TIMEOUT_MS,
  });

  cachedTransport = { key, transport };
  return transport;
}

/**
 * Sends transactional email over SMTP.
 * Never throws to the caller — logs and returns a structured SmtpSendResult,
 * the same contract the Mailjet provider offers.
 *
 * The password never reaches a log: failures record the error code and message
 * rather than the nodemailer error object, which carries the server transcript.
 */
export async function sendSmtpEmail(
  payload: EmailPayload,
  config: SmtpConfig,
): Promise<SmtpSendResult> {
  const message: SendMailOptions = {
    from: { address: config.fromEmail, name: config.fromName },
    to: payload.name ? { address: payload.to, name: payload.name } : payload.to,
    subject: payload.subject,
    text: payload.text,
    html: payload.html,
    ...(payload.replyTo ? { replyTo: payload.replyTo } : {}),
  };

  try {
    const info = await getTransport(config).sendMail(message);

    // An SMTP server can take the message and still refuse the recipient.
    const rejected = info.rejected ?? [];
    if (rejected.length > 0) {
      logger.error(
        { to: payload.to, subject: payload.subject, rejectedCount: rejected.length },
        'SMTP server rejected the recipient',
      );
      return {
        success: false,
        errorCode: 'RECIPIENT_REJECTED',
        errorMessage: `The SMTP server rejected ${rejected.length} recipient(s)`,
      };
    }

    logger.info(
      { to: payload.to, subject: payload.subject, messageId: info.messageId },
      'SMTP email delivered successfully',
    );

    return { success: true, messageId: info.messageId };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    const errorCode =
      typeof (err as { code?: unknown })?.code === 'string'
        ? (err as { code: string }).code
        : 'SMTP_ERROR';

    logger.error(
      { errorCode, errorMessage, to: payload.to, subject: payload.subject },
      'Failed to send email over SMTP',
    );

    return { success: false, errorCode, errorMessage };
  }
}
