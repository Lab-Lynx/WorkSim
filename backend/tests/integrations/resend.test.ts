import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const { sendResendEmail } = await import('../../src/integrations/resend.js');

const config = { apiKey: 're_test_key', from: 'WorkSim <noreply@example.com>' };
const input = {
  to: 'ada@example.com',
  subject: 'Verify your email',
  html: '<p>Hi</p>',
  text: 'Hi',
};

describe('sendResendEmail', () => {
  beforeEach(() => vi.clearAllMocks());

  it('posts the message to Resend with the bearer key', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 'email-1' }) });

    await expect(sendResendEmail(input, config)).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer re_test_key' }),
        body: JSON.stringify({
          from: config.from,
          to: ['ada@example.com'],
          subject: input.subject,
          html: input.html,
          text: input.text,
        }),
      }),
    );
  });

  it('sends the reply address when there is one', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 'email-1' }) });
    await sendResendEmail({ ...input, replyTo: 'visitor@example.com' }, config);
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toMatchObject({
      reply_to: 'visitor@example.com',
    });
  });

  it('throws a bad gateway error when Resend rejects the message', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ name: 'validation_error', message: 'domain not verified' }),
    });

    await expect(sendResendEmail(input, config)).rejects.toMatchObject({
      statusCode: 502,
      message: 'The email provider rejected the message',
    });
  });

  it('stops waiting after a time limit, so a slow provider cannot hold the request', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 'email-1' }) });
    await sendResendEmail(input, config);
    expect(fetchMock.mock.calls[0]![1].signal).toBeInstanceOf(AbortSignal);
  });

  it('throws a bad gateway error when Resend is unreachable', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    await expect(sendResendEmail(input, config)).rejects.toMatchObject({
      statusCode: 502,
      message: 'Could not reach the email provider',
    });
  });
});
