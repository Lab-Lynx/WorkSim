import { PaymentStatus } from '@prisma/client';
import { z } from 'zod';
import { stripControlCharacters } from '../lib/ai/untrusted-text.js';

/*
 * z.object() drops unknown keys, and the validate middleware puts the parsed body back on the
 * request. So status, provider, amount, role or userId in a body never reach a service (TC-165).
 */

const paymentIdParam = z.object({ paymentId: z.string().uuid('paymentId must be a valid UUID') });

/** EP-36 */
export const createIntentSchema = z.object({
  body: z.object({
    method: z.enum(['cbe', 'telebirr'], { message: 'method must be cbe or telebirr' }),
  }),
});

/** EP-37. The service checks the format, because ownership and expiry must be checked first. */
export const verifyIntentSchema = z.object({
  params: z.object({ intentId: z.string().uuid('intentId must be a valid UUID') }),
  body: z.object({ reference: z.string({ message: 'reference is required' }).max(200) }),
});

/** EP-41 */
export const listAdminPaymentsSchema = z.object({
  query: z.object({
    status: z.enum(PaymentStatus).default(PaymentStatus.under_review),
    cursor: z.string().uuid('cursor must be a valid UUID').optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
});
export type ListAdminPaymentsQuery = z.infer<typeof listAdminPaymentsSchema>['query'];

/** EP-42 */
export const adminPaymentParamsSchema = z.object({ params: paymentIdParam });

/** EP-43. The body is optional. */
export const approvePaymentSchema = z.object({
  params: paymentIdParam,
  body: z.object({ note: z.string().overwrite(stripControlCharacters).trim().max(500).optional() }).default({}),
});

/** EP-44 */
export const rejectPaymentSchema = z.object({
  params: paymentIdParam,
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
