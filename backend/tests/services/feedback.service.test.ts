import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = {
  feedbackMessage: { create: vi.fn(), findMany: vi.fn() },
  user: { findMany: vi.fn() },
};
vi.mock('../../src/config/db.js', () => ({ prisma: db }));

const { createFeedback, listFeedback } = await import('../../src/services/feedback.service.js');

const createdAt = new Date('2026-12-01T10:00:00Z');
const row = (id: string, userId: string | null, message = 'text') => ({
  id,
  userId,
  page: '/tickets',
  message,
  createdAt,
});

/** The queries themselves run on a real database in feedback.integration.test.ts. */
describe('feedback.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.user.findMany.mockResolvedValue([{ id: 'u1', email: 'u1@example.com' }]);
  });

  it('stores the text as it is, and no page as null', async () => {
    await createFeedback('u1', { message: '<b>Hi</b>', page: '' });
    expect(db.feedbackMessage.create).toHaveBeenCalledWith({
      data: { userId: 'u1', message: '<b>Hi</b>', page: null },
    });
  });

  it('adds the user, or null when the user is unknown or gone', async () => {
    db.feedbackMessage.findMany.mockResolvedValue([row('f3', 'u1'), row('f2', 'gone'), row('f1', null)]);
    const { items } = await listFeedback({ limit: 20 });
    expect(items.map((item) => item.user)).toEqual([{ id: 'u1', email: 'u1@example.com' }, null, null]);
    expect(items[0]).toEqual({
      id: 'f3',
      user: { id: 'u1', email: 'u1@example.com' },
      page: '/tickets',
      message: 'text',
      createdAt,
    });
  });

  it('gives a next cursor only when there are more rows than the limit', async () => {
    db.feedbackMessage.findMany.mockResolvedValue([row('f3', null), row('f2', null), row('f1', null)]);
    const more = await listFeedback({ limit: 2 });
    expect(more.items.map(({ id }) => id)).toEqual(['f3', 'f2']);
    expect(more.nextCursor).toBe('f2');

    expect((await listFeedback({ limit: 3 })).nextCursor).toBeNull();
    db.feedbackMessage.findMany.mockResolvedValue([]);
    expect(await listFeedback({ limit: 2 })).toEqual({ items: [], nextCursor: null });
  });
});
