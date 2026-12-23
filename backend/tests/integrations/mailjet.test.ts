import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { sendMailjetEmail, escapeEmailName, createMailjetProvider } from '../../src/integrations/mailjet.js';
import logger from '../../src/utils/logger.js';

describe('Mailjet Provider (TC-12 – TC-15, FR-56, FR-59)', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  let loggerErrorSpy: ReturnType<typeof vi.spyOn>;
  let loggerWarnSpy: ReturnType<typeof vi.spyOn>;
  let loggerInfoSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    loggerErrorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);
    loggerWarnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => logger);
    loggerInfoSpy = vi.spyOn(logger, 'info').mockImplementation(() => logger);
  });

  afterEach(() => {
    fetchSpy?.mockRestore();
    loggerErrorSpy.mockRestore();
    loggerWarnSpy.mockRestore();
    loggerInfoSpy.mockRestore();
  });

  it('escapeEmailName escapes HTML control characters in recipient name', () => {
    expect(escapeEmailName('John Doe')).toBe('John Doe');
    expect(escapeEmailName('<script>alert("xss")</script>')).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    expect(escapeEmailName("O'Connor & Sons")).toBe('O&#39;Connor &amp; Sons');
    expect(escapeEmailName(undefined)).toBeUndefined();
  });

  it('sends the reply address when there is one', async () => {
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    const payload = { to: 'a@example.com', subject: 's', html: 'h', text: 't' };
    const config = { apiKey: 'k', apiSecret: 's', fromEmail: 'f@example.com', fromName: 'F' };
    await sendMailjetEmail({ ...payload, replyTo: 'visitor@example.com' }, config);
    await sendMailjetEmail(payload, config);
    const bodies = fetchSpy.mock.calls.map(
      (call) => JSON.parse((call[1] as RequestInit).body as string).Messages[0],
    );
    expect(bodies[0].ReplyTo).toEqual({ Email: 'visitor@example.com' });
    expect(bodies[1]).not.toHaveProperty('ReplyTo');
  });

  it('TC-12: sends the right sender, recipient, subject and body via Mailjet Send API v3.1', async () => {
    const mockResponse = {
      Messages: [
        {
          Status: 'success',
          To: [
            {
              Email: 'student@example.com',
              MessageUUID: 'uuid-12345',
              MessageID: 987654321,
            },
          ],
        },
      ],
    };

    fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(mockResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const config = {
      apiKey: 'test-api-key',
      apiSecret: 'test-api-secret',
      fromEmail: 'verified-sender@worksim.dev',
      fromName: 'WorkSim Platform',
    };

    const payload = {
      to: 'student@example.com',
      name: 'Jane Doe <Dev>',
      subject: 'Verify your WorkSim email',
      html: '<p>Click here to verify</p>',
      text: 'Click here to verify',
    };

    const result = await sendMailjetEmail(payload, config);

    expect(result.success).toBe(true);
    expect(result.messageId).toBe('987654321');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://api.mailjet.com/v3.1/send');
    expect(options?.method).toBe('POST');

    // Basic Auth
    const expectedAuth = 'Basic ' + Buffer.from('test-api-key:test-api-secret').toString('base64');
    expect((options?.headers as Record<string, string>)?.['Authorization']).toBe(expectedAuth);

    const body = JSON.parse(options?.body as string);
    expect(body.Messages).toHaveLength(1);
    const msg = body.Messages[0];
    expect(msg.From).toEqual({
      Email: 'verified-sender@worksim.dev',
      Name: 'WorkSim Platform',
    });
    expect(msg.To).toEqual([
      {
        Email: 'student@example.com',
        Name: 'Jane Doe &lt;Dev&gt;',
      },
    ]);
    expect(msg.Subject).toBe('Verify your WorkSim email');
    expect(msg.HTMLPart).toBe('<p>Click here to verify</p>');
    expect(msg.TextPart).toBe('Click here to verify');
  });

  it('TC-13: a Mailjet API error is logged and returns failure without throwing', async () => {
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          Messages: [
            {
              Status: 'error',
              Errors: [
                {
                  ErrorIdentifier: 'sender-not-verified',
                  ErrorCode: 'mj-001',
                  ErrorMessage: 'Sender domain not verified',
                  StatusCode: 400,
                },
              ],
            },
          ],
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const config = {
      apiKey: 'key',
      apiSecret: 'secret',
      fromEmail: 'unverified@other.com',
      fromName: 'WorkSim',
    };

    const result = await sendMailjetEmail(
      {
        to: 'user@example.com',
        subject: 'Welcome',
        html: '<p>Hi</p>',
        text: 'Hi',
      },
      config,
    );

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('mj-001');
    expect(result.errorMessage).toContain('Sender domain not verified');
    expect(loggerErrorSpy).toHaveBeenCalled();
  });

  it('TC-13: network error returns failure and logs without throwing', async () => {
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Connection refused'));

    const config = {
      apiKey: 'key',
      apiSecret: 'secret',
      fromEmail: 'from@worksim.dev',
      fromName: 'WorkSim',
    };

    const result = await sendMailjetEmail(
      {
        to: 'user@example.com',
        subject: 'Welcome',
        html: '<p>Hi</p>',
        text: 'Hi',
      },
      config,
    );

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('NETWORK_ERROR');
    expect(result.errorMessage).toContain('Connection refused');
    expect(loggerErrorSpy).toHaveBeenCalled();
  });

  it('createMailjetProvider wraps sendMailjetEmail into an EmailProvider', async () => {
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          Messages: [{ Status: 'success', To: [{ MessageID: 111 }] }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const provider = createMailjetProvider({
      apiKey: 'k',
      apiSecret: 's',
      fromEmail: 'a@b.com',
      fromName: 'WS',
    });

    await expect(
      provider.send({
        to: 'test@example.com',
        subject: 'Subj',
        html: '<b>hi</b>',
        text: 'hi',
      }),
    ).resolves.not.toThrow();
  });

  it.each([
    [200, true],
    [401, false],
  ])('the provider reports delivery for HTTP %i as %s and uses a time limit', async (status, delivered) => {
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status }));
    const provider = createMailjetProvider({
      apiKey: 'test-key',
      apiSecret: 'test-secret',
      fromEmail: 'sender@example.com',
      fromName: 'WorkSim',
    });

    await expect(
      provider.send({ to: 'a@x.com', subject: 's', html: 'h', text: 't', type: 'verification' }),
    ).resolves.toEqual({ delivered });
    expect(fetchSpy.mock.calls[0]![1]?.signal).toBeInstanceOf(AbortSignal);
  });
});
