import { z } from 'zod';
import { stripControlCharacters } from '../lib/ai/untrusted-text.js';

/** EP-55. Postgres cannot store a null character, so control characters are removed first. */
export const createFeedbackSchema = z.object({
  body: z.object(
    {
      message: z
        .string({ message: 'message is required' })
        .overwrite(stripControlCharacters)
        .trim()
        .min(1, 'message is required')
        .max(2000),
      page: z.string().overwrite(stripControlCharacters).trim().max(120).optional(),
    },
    { message: 'message is required' },
  ),
});

/** EP-57 */
export const listFeedbackSchema = z.object({
  query: z.object({
    cursor: z.string().uuid('cursor must be a valid UUID').optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
});
export type ListFeedbackQuery = z.infer<typeof listFeedbackSchema>['query'];
