import { z } from 'zod';
import { INVALID_REFERENCE_MESSAGE } from '@/lib/api/error-codes';

/**
 * EP-37. Only spaces are removed. Do not change the case: in a CBE receipt ID, `aB1` and `Ab1` are
 * different receipts. The server uses upper case where the case has no meaning.
 */
export const referenceSchema = z.object({
  reference: z
    .string()
    .transform((value) => value.replace(/\s+/g, ''))
    .pipe(z.string().regex(/^[A-Za-z0-9]{6,40}$/, INVALID_REFERENCE_MESSAGE)),
});

export type ReferenceFormValues = z.input<typeof referenceSchema>;
export type ReferenceInput = z.output<typeof referenceSchema>;
