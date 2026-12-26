import { z } from 'zod';

/** Control characters, and the two Unicode characters that break a line without being one. */
const CONTROL_OR_LINE_BREAK = /[\p{Cc}\p{Zl}\p{Zp}]/u;

/** EP-12 — update display name only (Doc 5 / Doc 7). */
export const updateDisplayNameSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80, 'Name must be at most 80 characters')
      .refine((name) => !CONTROL_OR_LINE_BREAK.test(name), {
        message: 'Name must be on one line, without control characters',
      }),
  }),
});

export type UpdateDisplayNameInput = z.infer<typeof updateDisplayNameSchema>['body'];

/** EP-59 — accept the current terms (Doc 14 §14.8). The service checks the version itself. */
export const acceptTermsSchema = z.object({
  body: z.object({
    version: z
      .string()
      .trim()
      .min(1, 'Terms version is required')
      .max(40, 'Terms version is too long'),
  }),
});

export type AcceptTermsInput = z.infer<typeof acceptTermsSchema>['body'];
