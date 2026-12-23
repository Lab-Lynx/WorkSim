import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';
import { emailProvider } from '../../src/services/email.service.js';
import { resetIpRateLimits } from '../helpers/rate-limits.js';

/** The contact form on a real database, without a login (EP-65). */
describe('contact form (EP-65)', () => {
  let server: http.Server;
  let url: string;
  const supportEmail = env.SUPPORT_EMAIL;
  const send = vi.spyOn(emailProvider, 'send');
  const clean = () => prisma.$executeRawUnsafe('TRUNCATE TABLE "ContactMessage", "EmailLog"');

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/public/contact`;
  });
  beforeEach(async () => {
    await clean();
    await resetIpRateLimits();
    env.SUPPORT_EMAIL = 'support@example.com';
    send.mockReset().mockResolvedValue({ delivered: true });
  });
  afterEach(() => {
    env.SUPPORT_EMAIL = supportEmail;
  });
  afterAll(async () => {
    await clean();
    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  });

  const body = {
    firstName: 'Abeba',
    lastName: 'Tesfaye',
    email: 'abeba@example.com',
    topic: 'billing',
    message: 'ሰላም 👋 <script>alert(1)</script>',
  };
  const post = async (change: object = {}) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, ...change }),
    });
    return { status: response.status, json: (await response.json()) as { data: unknown; code?: string } };
  };

  it('saves the message and sends it to support, with the visitor as the reply address', async () => {
    const { status, json } = await post();
    expect(status).toBe(201);
    expect(json.data).toEqual({ received: true });
    expect(await prisma.contactMessage.findMany()).toEqual([
      expect.objectContaining({ ...body, emailedAt: expect.any(Date) }),
    ]);
    expect(send).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: 'support@example.com', replyTo: body.email, type: 'other' }),
    );
  });

  it('keeps the message when the email is not delivered', async () => {
    send.mockResolvedValueOnce({ delivered: false });
    expect((await post()).status).toBe(201);
    expect((await prisma.contactMessage.findFirstOrThrow()).emailedAt).toBeNull();
  });

  it('answers a bot like everybody else, but saves nothing', async () => {
    expect((await post({ website: 'x' })).status).toBe(201);
    expect(await prisma.contactMessage.count()).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  it('allows 5 messages in an hour, and does not count a wrong form', async () => {
    expect((await post({ email: 'wrong' })).status).toBe(400);
    for (let i = 0; i < 5; i++) expect((await post()).status).toBe(201);
    const { status, json } = await post();
    expect(status).toBe(429);
    expect(json.code).toBe('TOO_MANY_ATTEMPTS');
    expect(await prisma.contactMessage.count()).toBe(5);
  });
});
