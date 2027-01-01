import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// nodemailer is replaced so that no test can open a socket. Each test decides what
// createTransport hands back: a real jsonTransport transporter for the message-building
// cases, a stub for the failure cases.
const createTransport = vi.hoisted(() => vi.fn());
vi.mock('nodemailer', () => ({ createTransport }));

import { sendSmtpEmail, type SmtpConfig } from '../../src/integrations/smtp.js';
import {
  emailProvider,
  setEmailProvider,
  sendVerificationEmail,
  type EmailPayload,
} from '../../src/services/email.service.js';
import logger from '../../src/utils/logger.js';

/** The real createTransport, used to build jsonTransport transporters. */
let realCreateTransport: typeof import('nodemailer').createTransport;

const config = (overrides: Partial<SmtpConfig> = {}): SmtpConfig => ({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  user: 'sender@gmail.com',
  pass: 'app-password-not-the-account-password',
  fromEmail: 'no-reply@worksim.dev',
  fromName: 'WorkSim',
  ...overrides,
});

const payload = (overrides: Partial<EmailPayload> = {}): EmailPayload => ({
  to: 'student@example.com',
  subject: 'Verify your WorkSim email',
  html: '<p>Click here to verify</p>',
  text: 'Click here to verify',
  ...overrides,
});

interface JsonSendInfo {
  messageId: string;
  message: string;
  envelope: { from: string; to: string[] };
}

/** The message jsonTransport composed, parsed back out of the send result. */
const composedMessage = (info: JsonSendInfo): Record<string, unknown> =>
  JSON.parse(info.message) as Record<string, unknown>;

describe('SMTP provider (EMAIL_PROVIDER=smtp)', () => {
  let loggerErrorSpy: ReturnType<typeof vi.spyOn>;
  let loggerInfoSpy: ReturnType<typeof vi.spyOn>;

  beforeAll(async () => {
    ({ createTransport: realCreateTransport } =
      await vi.importActual<typeof import('nodemailer')>('nodemailer'));
  });

  beforeEach(() => {
    createTransport.mockReset();
    loggerErrorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);
    loggerInfoSpy = vi.spyOn(logger, 'info').mockImplementation(() => logger);
  });

  afterEach(() => {
    loggerErrorSpy.mockRestore();
    loggerInfoSpy.mockRestore();
  });

  /**
   * Composes every message with the real nodemailer and records what it produced.
   * The provider keeps one transport per server, so each test below uses its own
   * `host` and therefore gets a transport of its own.
   */
  const recordJsonTransport = (): JsonSendInfo[] => {
    const sent: JsonSendInfo[] = [];
    createTransport.mockImplementation(() => {
      const transporter = realCreateTransport({ jsonTransport: true });
      return {
        sendMail: async (message: unknown) => {
          const info = (await transporter.sendMail(message as never)) as unknown as JsonSendInfo;
          sent.push(info);
          return info;
        },
      };
    });
    return sent;
  };

  it('builds the message with the configured sender and the given recipient, subject and bodies', async () => {
    const sent = recordJsonTransport();

    const result = await sendSmtpEmail(
      payload({ name: 'Jane Doe' }),
      config({ host: 'smtp.build-message.test' }),
    );

    expect(result.success).toBe(true);
    expect(result.messageId).toBeTruthy();

    expect(sent).toHaveLength(1);
    const message = composedMessage(sent[0]!);
    expect(message.from).toEqual({ address: 'no-reply@worksim.dev', name: 'WorkSim' });
    expect(message.to).toEqual([{ address: 'student@example.com', name: 'Jane Doe' }]);
    expect(message.subject).toBe('Verify your WorkSim email');
    expect(message.text).toBe('Click here to verify');
    expect(message.html).toBe('<p>Click here to verify</p>');
    expect(message).not.toHaveProperty('replyTo');

    // The envelope is what the SMTP server would actually be told.
    expect(sent[0]!.envelope).toEqual({
      from: 'no-reply@worksim.dev',
      to: ['student@example.com'],
    });
  });

  it('sends a reply address only when the payload carries one', async () => {
    const sent = recordJsonTransport();

    await sendSmtpEmail(
      payload({ replyTo: 'visitor@example.com' }),
      config({ host: 'smtp.reply-to.test' }),
    );
    await sendSmtpEmail(payload(), config({ host: 'smtp.reply-to.test' }));

    expect(composedMessage(sent[0]!).replyTo).toEqual([
      { address: 'visitor@example.com', name: '' },
    ]);
    expect(composedMessage(sent[1]!)).not.toHaveProperty('replyTo');
  });

  it('opens the transport with the configured server, credentials and time limit', async () => {
    recordJsonTransport();

    await sendSmtpEmail(payload(), config({ host: 'smtp.options.test', port: 587, secure: false }));

    expect(createTransport).toHaveBeenCalledTimes(1);
    const options = createTransport.mock.calls[0]![0] as Record<string, unknown>;
    expect(options.host).toBe('smtp.options.test');
    expect(options.port).toBe(587);
    expect(options.secure).toBe(false);
    expect(options.auth).toEqual({
      user: 'sender@gmail.com',
      pass: 'app-password-not-the-account-password',
    });
    expect(options.connectionTimeout).toBeGreaterThan(0);
    expect(options.greetingTimeout).toBeGreaterThan(0);
    expect(options.socketTimeout).toBeGreaterThan(0);
  });

  it('reuses one transport for the same server and builds a new one when the server changes', async () => {
    recordJsonTransport();

    await sendSmtpEmail(payload(), config({ host: 'smtp.reuse.test' }));
    await sendSmtpEmail(payload(), config({ host: 'smtp.reuse.test' }));
    expect(createTransport).toHaveBeenCalledTimes(1);

    await sendSmtpEmail(payload(), config({ host: 'smtp.reuse-other.test' }));
    expect(createTransport).toHaveBeenCalledTimes(2);
  });

  it('reports failure without throwing when the server refuses the connection', async () => {
    const refused = Object.assign(new Error('Invalid login: 535 Username and Password not accepted'), {
      code: 'EAUTH',
    });
    createTransport.mockReturnValue({ sendMail: vi.fn().mockRejectedValue(refused) });

    const result = await sendSmtpEmail(payload(), config({ host: 'smtp.auth-failure.test' }));

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('EAUTH');
    expect(result.errorMessage).toContain('Username and Password not accepted');
    expect(loggerErrorSpy).toHaveBeenCalled();
  });

  it('labels an error with no code so the email log always has one', async () => {
    createTransport.mockReturnValue({ sendMail: vi.fn().mockRejectedValue(new Error('socket hang up')) });

    const result = await sendSmtpEmail(payload(), config({ host: 'smtp.no-code.test' }));

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('SMTP_ERROR');
  });

  it('reports failure when the server takes the message but rejects the recipient', async () => {
    createTransport.mockReturnValue({
      sendMail: vi.fn().mockResolvedValue({
        messageId: '<id@worksim.dev>',
        accepted: [],
        rejected: ['student@example.com'],
      }),
    });

    const result = await sendSmtpEmail(payload(), config({ host: 'smtp.rejected.test' }));

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('RECIPIENT_REJECTED');
  });

  it('keeps the password out of every log line', async () => {
    const pass = 'abcd efgh ijkl mnop';
    createTransport.mockReturnValue({
      sendMail: vi.fn().mockRejectedValue(
        Object.assign(new Error('Invalid login'), { code: 'EAUTH', response: '535 rejected' }),
      ),
    });

    await sendSmtpEmail(payload(), config({ host: 'smtp.secrets.test', pass }));

    const logged = JSON.stringify([...loggerErrorSpy.mock.calls, ...loggerInfoSpy.mock.calls]);
    expect(logged).not.toContain(pass);
  });

  describe('the deliver() contract in email.service', () => {
    const originalSend = emailProvider.send;
    afterEach(() => setEmailProvider({ send: originalSend }));

    it('a failed SMTP send makes a verification email throw', async () => {
      createTransport.mockReturnValue({
        sendMail: vi.fn().mockRejectedValue(new Error('Connection refused')),
      });
      setEmailProvider({
        send: async (p) => {
          const { success } = await sendSmtpEmail(p, config({ host: 'smtp.contract-fail.test' }));
          return { delivered: success };
        },
      });

      await expect(sendVerificationEmail('student@example.com', 'rawtok')).rejects.toThrow(
        'The email provider did not deliver the email',
      );
    });

    it('a successful SMTP send lets a verification email through', async () => {
      recordJsonTransport();
      setEmailProvider({
        send: async (p) => {
          const { success } = await sendSmtpEmail(p, config({ host: 'smtp.contract-ok.test' }));
          return { delivered: success };
        },
      });

      await expect(sendVerificationEmail('student@example.com', 'rawtok')).resolves.toBeUndefined();
    });
  });
});
