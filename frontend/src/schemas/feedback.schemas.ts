import { z } from 'zod';

export const FEEDBACK_MAX_LENGTH = 2000;

/** EP-55 */
export const feedbackSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Write a message first')
    .max(FEEDBACK_MAX_LENGTH, `Use at most ${FEEDBACK_MAX_LENGTH} characters`),
  page: z.string().trim().max(120).optional(),
});

export type FeedbackInput = z.infer<typeof feedbackSchema>;
