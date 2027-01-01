import { z } from 'zod';
import { env } from '../../config/env.js';
import logger from '../../utils/logger.js';
import { verifyEtVerifier } from '../verify-et.js';
import type { ManualPaymentVerifier, VerifyInput, VerifyResult } from './manual-verifier.js';

/** Sends every payment to the admin review queue (PAYMENT_VERIFIER=manual_only). */
export const manualOnlyVerifier: ManualPaymentVerifier = {
  verify: async () => ({ outcome: 'provider_unavailable' }),
};

let override: ManualPaymentVerifier | null = null;

/** Tests put a fake here, so no test ever calls the real provider. Pass null to undo. */
export const setManualVerifier = (verifier: ManualPaymentVerifier | null): void => {
  override = verifier;
};

/** Without an API key nothing can be checked, so an admin reviews every payment. */
export const getManualVerifier = (): ManualPaymentVerifier => {
  if (override) return override;
  return env.PAYMENT_VERIFIER === 'verify_et' && env.VERIFY_ET_API_KEY
    ? verifyEtVerifier
    : manualOnlyVerifier;
};

/** References are payment data, so logs only ever show the last 4 characters (TC-56). */
export const maskReference = (reference: string): string => `***${reference.slice(-4)}`;

const money = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/);
const evidence = z
  .object({
    amountFound: money.optional(),
    receiverMatch: z.enum(['matched', 'mismatch', 'ambiguous', 'not_checked']).optional(),
    paidAt: z.date().optional(),
    providerRef: z.string().optional(),
    confirmedBefore: z.boolean().optional(),
    payerName: z.string().optional(),
  })
  .optional();
const resultSchema = z.discriminatedUnion('outcome', [
  z.object({
    outcome: z.literal('verified'),
    amount: money,
    paidAt: z.date(),
    payerName: z.string().optional(),
    references: z.array(z.string()).optional(),
    evidence,
  }),
  z.object({ outcome: z.literal('not_found'), evidence }),
  z.object({ outcome: z.literal('amount_too_low'), foundAmount: money, evidence }),
  z.object({ outcome: z.literal('wrong_receiver'), evidence }),
  z.object({ outcome: z.literal('too_early'), paidAt: z.date(), evidence }),
  z.object({ outcome: z.literal('provider_unavailable'), evidence }),
]);

/**
 * Ask the verifier, but never throw and never wait longer than the timeout. A timeout, an error or
 * an answer we cannot read all become `provider_unavailable`, so the payment goes to review and the
 * user is not asked to pay again (FR-68).
 */
export const verifyManualPayment = async (input: VerifyInput): Promise<VerifyResult> => {
  const log = { method: input.method, reference: maskReference(input.reference) };
  let timer: NodeJS.Timeout | undefined;
  try {
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('timeout')), env.VERIFY_ET_TIMEOUT_MS);
    });
    const answer = await Promise.race([getManualVerifier().verify(input), timeout]);
    const parsed = resultSchema.safeParse(answer);
    if (parsed.success) {
      logger.info({ ...log, outcome: parsed.data.outcome }, 'Payment verifier answered');
      return parsed.data;
    }
    // An unreadable answer is a contract mismatch a human must fix, not a transient hiccup.
    logger.error(log, 'Payment verifier gave an answer we cannot read');
  } catch (error) {
    // Only the error type: a provider's message can repeat the full reference or the API key.
    const reason =
      error instanceof Error && error.message === 'timeout'
        ? 'timeout'
        : error instanceof Error
          ? error.name
          : 'unknown';
    logger.warn({ ...log, reason }, 'Payment verifier failed');
  } finally {
    clearTimeout(timer);
  }
  return { outcome: 'provider_unavailable' };
};
