import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = { contactMessage: { create: vi.fn(), update: vi.fn(), findMany: vi.fn() } };
const env = { SUPPORT_EMAIL: 'support@example.com' as string | undefined };
const sendContactEmail = vi.fn();
const getEmailCountsToday = vi.fn();
vi.mock('../../src/config/db.js', () => ({ prisma: db }));
vi.mock('../../src/config/env.js', () => ({ env }));
vi.mock('../../src/services/email.service.js', () => ({ sendContactEmail }));
vi.mock('../../src/services/email-log.service.js', () => ({ getEmailCountsToday }));
vi.mock('../../src/utils/logger.js', () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const { createContactMessage, listContactMessages } =
  await import('../../src/services/contact.service.js');

const input = {
  firstName: 'Abeba',
  lastName: 'Tesfaye',
  email: 'abeba@example.com',
  topic: 'billing' as const,
  message: 'I paid but I have no pass.',
};

describe('contact.service (EP-65)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.SUPPORT_EMAIL = 'support@example.com';
    db.contactMessage.create.mockResolvedValue({ id: 'c1' });
    getEmailCountsToday.mockResolvedValue({ sent: 3, failed: 0, softLimit: 180 });
  });

  it('saves the message, sends it, and remembers that it was sent', async () => {
    await createContactMessage(input);
    expect(db.contactMessage.create).toHaveBeenCalledWith({ data: input });
    expect(sendContactEmail).toHaveBeenCalledWith('support@example.com', input);
    expect(db.contactMessage.update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: { emailedAt: expect.any(Date) },
    });
  });

  it('does nothing when a bot filled in the hidden field', async () => {
    await createContactMessage({ ...input, website: 'https://spam.example' });
    expect(db.contactMessage.create).not.toHaveBeenCalled();
    expect(sendContactEmail).not.toHaveBeenCalled();
  });

  it('keeps the message when the email fails', async () => {
    sendContactEmail.mockRejectedValueOnce(new Error('provider down'));
    await expect(createContactMessage(input)).resolves.toBeUndefined();
    expect(db.contactMessage.create).toHaveBeenCalledOnce();
    expect(db.contactMessage.update).not.toHaveBeenCalled();
  });

  it('only saves at the daily email limit, or without a support address', async () => {
    getEmailCountsToday.mockResolvedValueOnce({ sent: 180, failed: 0, softLimit: 180 });
    await createContactMessage(input);
    env.SUPPORT_EMAIL = undefined;
    await createContactMessage(input);
    expect(db.contactMessage.create).toHaveBeenCalledTimes(2);
    expect(sendContactEmail).not.toHaveBeenCalled();
  });

  it('fails when the message could not be saved', async () => {
    db.contactMessage.create.mockRejectedValueOnce(new Error('db down'));
    await expect(createContactMessage(input)).rejects.toThrow('db down');
    expect(sendContactEmail).not.toHaveBeenCalled();
  });
});

const createdAt = new Date('2026-12-01T10:00:00Z');
const row = (id: string, emailedAt: Date | null = null) => ({
  ...input,
  id,
  emailedAt,
  createdAt,
});

/** The queries themselves run on a real database in contact.integration.test.ts. */
describe('listContactMessages (EP-66)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('gives the sender, the topic and whether support was emailed', async () => {
    db.contactMessage.findMany.mockResolvedValue([row('c2', createdAt), row('c1')]);

    const { items } = await listContactMessages({ limit: 20 });

    expect(items).toEqual([
      {
        id: 'c2',
        name: 'Abeba Tesfaye',
        email: 'abeba@example.com',
        topic: 'billing',
        message: 'I paid but I have no pass.',
        emailed: true,
        createdAt,
      },
      expect.objectContaining({ id: 'c1', emailed: false }),
    ]);
  });

  it('asks for the newest first, and pages from the cursor', async () => {
    db.contactMessage.findMany.mockResolvedValue([]);

    await listContactMessages({ limit: 20, cursor: 'c9' });

    expect(db.contactMessage.findMany).toHaveBeenCalledWith({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 21,
      cursor: { id: 'c9' },
      skip: 1,
    });
  });

  it('gives a next cursor only when there are more rows than the limit', async () => {
    db.contactMessage.findMany.mockResolvedValue([row('c3'), row('c2'), row('c1')]);
    const more = await listContactMessages({ limit: 2 });
    expect(more.items.map(({ id }) => id)).toEqual(['c3', 'c2']);
    expect(more.nextCursor).toBe('c2');

    expect((await listContactMessages({ limit: 3 })).nextCursor).toBeNull();
    db.contactMessage.findMany.mockResolvedValue([]);
    expect(await listContactMessages({ limit: 2 })).toEqual({ items: [], nextCursor: null });
  });
});
