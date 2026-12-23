import { z } from 'zod';
import { stripControlCharacters } from '../lib/ai/untrusted-text.js';

/** Control characters, and the two Unicode characters that break a line without being one. */
const CONTROL_OR_LINE_BREAK = /[\p{Cc}\p{Zl}\p{Zp}]/u;

/** EP-52. The name is public and cannot be changed later. */
export const claimCertificateSchema = z.object({
  body: z.object(
    {
      displayName: z
        .string({ message: 'displayName is required' })
        .trim()
        .min(2, 'Name must be at least 2 characters')
        .max(80, 'Name must be at most 80 characters')
        .refine((name) => !CONTROL_OR_LINE_BREAK.test(name), {
          message: 'Name must be on one line, without control characters',
        }),
    },
    { message: 'displayName is required' },
  ),
});

/** EP-54. Only the alphabet is checked, so a link that was cut off still gives 404. */
export const publicCertificateSchema = z.object({
  params: z.object({ publicId: z.string().regex(/^[\w-]+$/, 'publicId is not valid') }),
});

/** EP-49 */
export const revokeCertificateSchema = z.object({
  params: z.object({ certificateId: z.string().uuid('certificateId must be a valid UUID') }),
  body: z.object(
    {
      reason: z
        .string({ message: 'reason is required' })
        .overwrite(stripControlCharacters)
        .trim()
        .min(5)
        .max(500),
    },
    { message: 'reason is required' },
  ),
});
