import { describe, expect, it } from 'vitest';
import { CONTACT_TOPICS, contactSchema, isContactTopic } from '@/schemas/contact.schemas';

const good = {
  firstName: 'Abeba',
  lastName: 'Tesfaye',
  email: 'abeba@example.com',
  topic: 'billing',
  message: 'I paid but I have no pass.',
};

describe('contactSchema (EP-65)', () => {
  it('takes every topic', () => {
    for (const topic of Object.keys(CONTACT_TOPICS))
      expect(contactSchema.safeParse({ ...good, topic }).success).toBe(true);
  });

  it.each([
    [{ firstName: ' ' }, 'Enter your first name'],
    [{ lastName: '' }, 'Enter your last name'],
    [{ email: 'abc' }, 'Enter a valid email address'],
    [{ topic: '' }, 'Choose a topic'],
    [{ message: 'Hi' }, 'Write at least 10 characters'],
    [{ message: 'a'.repeat(2001) }, 'Use at most 2000 characters'],
  ])('%j gives a clear error', (change, message) => {
    expect(contactSchema.safeParse({ ...good, ...change }).error?.issues[0]?.message).toBe(message);
  });

  it('knows which words are topics', () => {
    expect(isContactTopic('team')).toBe(true);
    expect(isContactTopic('toString')).toBe(false);
    expect(isContactTopic(null)).toBe(false);
  });
});
