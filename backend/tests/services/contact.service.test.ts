import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = { contactMessage: { create: vi.fn(), update: vi.fn() } };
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

const { createContactMessage } = await import('../../src/services/contact.service.js');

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
