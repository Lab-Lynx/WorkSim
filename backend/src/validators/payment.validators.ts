import { PaymentStatus } from '@prisma/client';
import { z } from 'zod';
import { MANUAL_METHODS } from '../integrations/payments/manual-verifier.js';
import { stripControlCharacters } from '../lib/ai/untrusted-text.js';
import { MANUAL_PROVIDERS } from '../services/payment-methods.js';

/*
 * z.object() drops unknown keys, and the validate middleware puts the parsed body back on the
 * request. So status, provider, amount, role or userId in a body never reach a service (TC-165).
 */

const paymentIdParam = z.object({ paymentId: z.string().uuid('paymentId must be a valid UUID') });

/** EP-36. `payeeAccountId` picks one of the bank's accounts; without it the user gets the first. */
export const createIntentSchema = z.object({
  body: z.object({
    method: z.enum(MANUAL_METHODS, {
      message: `method must be one of ${MANUAL_METHODS.join(', ')}`,
    }),
    payeeAccountId: z.string().uuid('payeeAccountId must be a valid UUID').optional(),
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

// --- Receiving accounts (admin) ---

const payeeAccountIdParam = z.object({
  accountId: z.string().uuid('accountId must be a valid UUID'),
});

const cleanText = (max: number) =>
  z.string().overwrite(stripControlCharacters).trim().min(1).max(max);

/** Only a manual bank or wallet can receive a transfer. Chapa is never a payee account. */
const manualProvider = z.enum(MANUAL_PROVIDERS as [string, ...string[]], {
  message: 'provider must be a manual bank or wallet',
});

export const listPayeeAccountsSchema = z.object({
  query: z.object({ provider: manualProvider.optional() }),
});
export type ListPayeeAccountsQuery = z.infer<typeof listPayeeAccountsSchema>['query'];

/**
 * `kind` is not accepted: the provider already decides whether the account is a number or a phone,
 * so it cannot be sent wrong.
 */
export const createPayeeAccountSchema = z.object({
  body: z.object({
    provider: manualProvider,
    value: cleanText(64),
    holderName: cleanText(120),
    label: cleanText(60).optional(),
    enabled: z.boolean().optional(),
  }),
});

/** Changing `enabled` is how an account is switched on and off. */
export const updatePayeeAccountSchema = z.object({
  params: payeeAccountIdParam,
  body: z
    .object({
      value: cleanText(64).optional(),
      holderName: cleanText(120).optional(),
      label: cleanText(60).nullable().optional(),
      enabled: z.boolean().optional(),
    })
    .refine((body) => Object.keys(body).length > 0, { message: 'nothing to change' }),
});
