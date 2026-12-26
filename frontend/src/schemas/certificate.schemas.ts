import { z } from 'zod';

const CONTROL_OR_LINE_BREAK = /[\p{Cc}\p{Zl}\p{Zp}]/u;

/** EP-52. The name is public and cannot be changed later. */
export const claimCertificateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be at most 80 characters')
    .refine((name) => !CONTROL_OR_LINE_BREAK.test(name), 'Name must be on one line'),
});

export type ClaimCertificateInput = z.infer<typeof claimCertificateSchema>;
