import { z } from 'zod';

/** EP-12 — update display name only (Doc 5 / Doc 7). */
export const updateDisplayNameSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters'),
  }),
});

export type UpdateDisplayNameInput = z.infer<typeof updateDisplayNameSchema>['body'];

/** EP-59 — accept the current terms (Doc 14 §14.8). The service checks the version itself. */
export const acceptTermsSchema = z.object({
  body: z.object({
    version: z.string().trim().min(1, 'Terms version is required'),
  }),
});

export type AcceptTermsInput = z.infer<typeof acceptTermsSchema>['body'];
