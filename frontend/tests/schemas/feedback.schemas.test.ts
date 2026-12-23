import { describe, expect, it } from 'vitest';
import { feedbackSchema } from '@/schemas/feedback.schemas';

describe('feedbackSchema', () => {
  it('needs a message of 1 to 2000 characters', () => {
    expect(feedbackSchema.safeParse({ message: '   ' }).success).toBe(false);
    expect(feedbackSchema.safeParse({ message: 'a'.repeat(2001) }).success).toBe(false);
    expect(feedbackSchema.safeParse({ message: 'a'.repeat(2000) }).success).toBe(true);
  });

  it('has an optional page of at most 120 characters', () => {
    expect(feedbackSchema.parse({ message: 'Hi', page: '/billing' }).page).toBe('/billing');
    expect(feedbackSchema.safeParse({ message: 'Hi', page: 'a'.repeat(121) }).success).toBe(false);
  });
});
