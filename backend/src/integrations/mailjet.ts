import { EMAIL_TIMEOUT_MS } from '../constants/index.js';
import logger from '../utils/logger.js';
import type { EmailProvider, EmailPayload } from '../services/email.service.js';

const MAILJET_SEND_URL = 'https://api.mailjet.com/v3.1/send';

export interface MailjetConfig {
  apiKey: string;
  apiSecret: string;
  fromEmail: string;
  fromName: string;
}

export interface MailjetSendResult {
  success: boolean;
  messageId?: string;
  errorCode?: string;
  errorMessage?: string;
}

/**
 * Escapes HTML characters in recipient or sender names to prevent header/HTML injection.
 */
export function escapeEmailName(name?: string): string | undefined {
  if (!name) return undefined;
  return name
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sends transactional email through Mailjet Send API v3.1.
 * Never throws exceptions to caller — logs errors and returns a structured MailjetSendResult.
 */
export async function sendMailjetEmail(
  payload: EmailPayload,
  config: MailjetConfig,
): Promise<MailjetSendResult> {
  const escapedRecipientName = escapeEmailName(payload.name);
  const authHeader = 'Basic ' + Buffer.from(`${config.apiKey}:${config.apiSecret}`).toString('base64');

  const messageBody = {
    Messages: [
      {
        From: {
          Email: config.fromEmail,
          Name: config.fromName,
        },
        To: [
          {
            Email: payload.to,
            ...(escapedRecipientName ? { Name: escapedRecipientName } : {}),
          },
        ],
        ...(payload.replyTo ? { ReplyTo: { Email: payload.replyTo } } : {}),
        Subject: payload.subject,
        TextPart: payload.text,
        HTMLPart: payload.html,
      },
    ],
  };

  try {
    const response = await fetch(MAILJET_SEND_URL, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messageBody),
      signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
    });

    const data = (await response.json().catch(() => null)) as {
      Messages?: Array<{
        Status?: string;
        Errors?: Array<{
          ErrorIdentifier?: string;
          ErrorCode?: string;
          ErrorMessage?: string;
          StatusCode?: number;
        }>;
        To?: Array<{
          Email?: string;
          MessageUUID?: string;
          MessageID?: number;
        }>;
      }>;
      ErrorMessage?: string;
      StatusCode?: number;
    } | null;

    if (!response.ok) {
      const firstError = data?.Messages?.[0]?.Errors?.[0];
      const errorCode = firstError?.ErrorCode || firstError?.ErrorIdentifier || `HTTP_${response.status}`;
      const errorMessage = firstError?.ErrorMessage || data?.ErrorMessage || `Mailjet API request failed with status ${response.status}`;

      logger.error(
        { statusCode: response.status, errorCode, errorMessage, to: payload.to, subject: payload.subject },
        'Mailjet rejected email delivery',
      );

      return {
        success: false,
        errorCode,
        errorMessage,
      };
    }

    const messageResult = data?.Messages?.[0];
    if (messageResult?.Status === 'error') {
      const firstError = messageResult.Errors?.[0];
      const errorCode = firstError?.ErrorCode || firstError?.ErrorIdentifier || 'MAILJET_SEND_ERROR';
      const errorMessage = firstError?.ErrorMessage || 'Mailjet message delivery failed';

      logger.error(
        { errorCode, errorMessage, to: payload.to, subject: payload.subject },
        'Mailjet reported error for email message',
      );

      return {
        success: false,
        errorCode,
        errorMessage,
      };
    }

    const messageId = messageResult?.To?.[0]?.MessageID?.toString() || messageResult?.To?.[0]?.MessageUUID;

    logger.info(
      { to: payload.to, subject: payload.subject, messageId },
      'Mailjet email delivered successfully',
    );

    return {
      success: true,
      messageId,
    };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    logger.error(
      { err, to: payload.to, subject: payload.subject },
      'Failed to reach Mailjet API',
    );

    return {
      success: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage,
    };
  }
}

/**
 * Creates an EmailProvider adapter wrapping Mailjet.
 */
export function createMailjetProvider(config: MailjetConfig): EmailProvider {
  return {
    send: async (payload: EmailPayload) => {
      const { success } = await sendMailjetEmail(payload, config);
      return { delivered: success };
    },
  };
}
