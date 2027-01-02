import { z } from 'zod';
import { stripControlCharacters } from '../lib/ai/untrusted-text.js';

export const CONTACT_TOPICS = [
  'billing',
  'refund',
  'login',
  'github',
  'scoring',
  'bug',
  'privacy',
  'team',
  'feedback',
  'other',
] as const;

const name = (label: string) =>
  z
    .string({ message: `${label} is required` })
    .overwrite(stripControlCharacters)
    // A name is one line.
    .overwrite((value) => value.replace(/\s+/g, ' '))
    .trim()
    .min(1, `${label} is required`)
    .max(80);

/** EP-65 */
export const createContactSchema = z.object({
  body: z.object(
    {
      firstName: name('firstName'),
      lastName: name('lastName'),
      email: z.string({ message: 'email is required' }).trim().max(254).email('email is not valid'),
      topic: z.enum(CONTACT_TOPICS, { message: 'topic is not valid' }),
      message: z
        .string({ message: 'message is required' })
        .overwrite(stripControlCharacters)
        .trim()
        .min(10, 'message must have at least 10 characters')
        .max(2000),
      /** People do not see this field. Only bots fill it in. */
      website: z.string().max(500).optional(),
    },
    { message: 'firstName, lastName, email, topic and message are required' },
  ),
});
export type CreateContactInput = z.infer<typeof createContactSchema>['body'];

/** EP-66: the admin list. Same page shape as the other admin lists. */
export const listContactMessagesSchema = z.object({
  query: z.object({
    cursor: z.string().uuid('cursor must be a valid UUID').optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
});
export type ListContactMessagesQuery = z.infer<typeof listContactMessagesSchema>['query'];
