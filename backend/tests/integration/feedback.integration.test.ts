import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';
import { listFeedback } from '../../src/services/feedback.service.js';
import { generateAccessToken } from '../../src/utils/jwt.js';
import { resetIpRateLimits } from '../helpers/rate-limits.js';

/** Feedback on a real database (EP-55, FR-106). */
describe('feedback (EP-55)', () => {
  let server: http.Server;
  let url: string;

  const truncate = () => prisma.$executeRawUnsafe('TRUNCATE TABLE "FeedbackMessage", "User" CASCADE');

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/feedback`;
  });

  afterAll(async () => {
    await truncate();
    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncate();
    await resetIpRateLimits();
  });

  // Not verified, because feedback only needs a login.
  const createUser = () =>
    prisma.user.create({ data: { email: `${randomUUID()}@example.com`, passwordHash: 'x' } });

  const send = async (userId: string | null, body: unknown, origin = env.CLIENT_URL) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        ...(userId ? { Cookie: `accessToken=${generateAccessToken({ id: userId, role: 'user' })}` } : {}),
      },
      body: JSON.stringify(body),
    });
    return { status: response.status, json: (await response.json()) as { data: unknown; code?: string } };
  };

  it('stores the message with the page and the user, and answers 201', async () => {
    const user = await createUser();
    const message = '<script>alert("x")</script>\nሰላም 👋 \'; DROP TABLE "User"; --';

    const { status, json } = await send(user.id, { message: `  ${message}  `, page: '/tickets' });

    expect(status).toBe(201);
    expect(json.data).toEqual({ received: true });
    expect(await prisma.feedbackMessage.findMany()).toEqual([
      expect.objectContaining({ userId: user.id, message, page: '/tickets' }),
    ]);
  });

  it('TC-165: always uses the signed-in user, whatever the body says', async () => {
    const [user, other] = [await createUser(), await createUser()];
    await send(user.id, { message: 'Hi', userId: other.id, id: randomUUID(), createdAt: '2000-01-01' });
    const [row] = await prisma.feedbackMessage.findMany();
    expect(row).toMatchObject({ userId: user.id, page: null });
    expect(row!.createdAt.getFullYear()).toBeGreaterThan(2000);
  });

  it('stores the longest message, also with characters that Postgres refuses', async () => {
    const user = await createUser();
    expect((await send(user.id, { message: '👋'.repeat(1000) })).status).toBe(201);
    expect((await send(user.id, { message: 'a\u0000b' })).status).toBe(201);
    expect((await send(user.id, { message: 'half \ud83d emoji' })).status).toBe(201);
    expect(await prisma.feedbackMessage.count({ where: { message: 'ab' } })).toBe(1);
  });

  it('needs a login, a good body and our own origin, and stores nothing without them', async () => {
    const user = await createUser();
    expect((await send(null, { message: 'Hi' })).status).toBe(401);
    expect((await send(user.id, { message: '   ' })).status).toBe(400);
    expect((await send(user.id, { message: 'a'.repeat(2001) })).status).toBe(400);
    expect((await send(user.id, { message: 'Hi', page: 'p'.repeat(121) })).status).toBe(400);
    expect((await send(user.id, { message: 'Hi' }, 'https://evil.example.com')).status).toBe(403);
    expect(await prisma.feedbackMessage.count()).toBe(0);
  });

  it('allows 10 messages in an hour for each user', async () => {
    const [user, other] = [await createUser(), await createUser()];
    for (let i = 0; i < 10; i++) expect((await send(user.id, { message: `m${i}` })).status).toBe(201);

    const { status, json } = await send(user.id, { message: 'one more' });

    expect(status).toBe(429);
    expect(json.code).toBe('TOO_MANY_ATTEMPTS');
    expect((await send(other.id, { message: 'Hi' })).status).toBe(201);
    expect(await prisma.feedbackMessage.count()).toBe(11);
  });

  describe('listFeedback', () => {
    it('is newest first, and pages stay in order when times are equal and rows are added', async () => {
      const at = (day: number) => new Date(Date.UTC(2026, 10, day));
      // Three of the five have the same time, so only the ID can order them.
      await prisma.feedbackMessage.createMany({
        data: [1, 2, 2, 2, 3].map((day, i) => ({ message: `m${i}`, createdAt: at(day) })),
      });
      const { items } = await listFeedback({ limit: 50 });
      expect(items.map(({ createdAt }) => createdAt.getUTCDate())).toEqual([3, 2, 2, 2, 1]);
      const all = items.map(({ id }) => id);

      const seen: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await listFeedback({ limit: 2, cursor });
        seen.push(...page.items.map(({ id }) => id));
        cursor = page.nextCursor ?? undefined;
        await prisma.feedbackMessage.create({ data: { message: 'new', createdAt: at(20) } });
      } while (cursor);

      expect(seen).toEqual(all);
    });

    it('a cursor that is gone gives an empty page', async () => {
      await prisma.feedbackMessage.create({ data: { message: 'Hi' } });
      expect(await listFeedback({ limit: 20, cursor: randomUUID() })).toEqual({ items: [], nextCursor: null });
    });

    it('keeps the message of a deleted user', async () => {
      const user = await createUser();
      await prisma.feedbackMessage.create({ data: { message: 'Hi', userId: user.id } });
      expect((await listFeedback({ limit: 20 })).items[0]?.user).toEqual({ id: user.id, email: user.email });
      await prisma.user.delete({ where: { id: user.id } });
      expect((await listFeedback({ limit: 20 })).items[0]).toMatchObject({ message: 'Hi', user: null });
    });
  });
});
