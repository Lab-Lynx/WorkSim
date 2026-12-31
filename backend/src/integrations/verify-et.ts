import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import { env } from '../config/env.js';
import logger from '../utils/logger.js';
import {
  isLegacyCbeReference,
  type ManualPaymentVerifier,
  type VerifyInput,
  type VerifyResult,
} from './payments/manual-verifier.js';

/**
 * Checks a CBE or Telebirr transfer with Verify.ET (Doc 14 §14.10, docs/verify-et.md).
 *
 * Main rule: `not_found` and the other refusals are only for a clear answer. Whatever is unclear
 * becomes `provider_unavailable`, so an admin looks at it and the user does not pay twice (FR-68).
 */
const DEFAULT_BASE_URL = 'https://verify.et';
/** The longest wait Verify.ET accepts, per bank. */
const MAX_WAIT_MS = { cbe: 5_000, telebirr: 8_000 } as const;
/** Time we keep for the network, so Verify.ET answers before we give up. */
const NETWORK_MS = 1_000;
const DEFAULT_POLL_MS = 1_500;
const CURRENCY = 'ETB';

const submitSchema = z.object({
  data: z.array(z.unknown()).default([]),
  requestId: z.string().optional(),
  verification: z.unknown().optional(),
  links: z.object({ pollAfterMs: z.number().positive().optional() }).optional(),
});

const statusSchema = z.object({
  data: z.object({ processingStatus: z.string(), status: z.string().optional() }),
  links: z.object({ pollAfterMs: z.number().positive().optional() }).optional(),
});

const outcomeSchema = z.object({ status: z.string(), verified: z.boolean().optional() });

const receiptSchema = z.object({
  amount: z.coerce.number().positive().finite(),
  currency: z.literal(CURRENCY),
  timestamp: z.iso.datetime({ offset: true }),
  senderName: z.string().nullish(),
  referenceNumber: z.string().nullish(),
  receiptNumber: z.string().nullish(),
  settlementAccountMatch: z.object({
    matched: z.boolean(),
    reason: z.string().nullish(),
    matchedSettlementAccount: z.string().nullish(),
  }),
});

type Receipt = z.infer<typeof receiptSchema>;

const UNAVAILABLE: VerifyResult = { outcome: 'provider_unavailable' };

/** Verify.ET answered with an error status. */
class VerifyEtError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
  ) {
    super('Verify.ET refused the request');
    this.name = 'VerifyEtError';
  }
}

const call = async (path: string, deadline: number, init: RequestInit = {}) => {
  const baseUrl = (env.VERIFY_ET_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { ...init.headers, 'x-api-key': env.VERIFY_ET_API_KEY ?? '' },
    signal: AbortSignal.timeout(Math.max(1, deadline - Date.now())),
    // A redirect could send the API key to another address.
    redirect: 'error',
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = z.object({ error: z.object({ code: z.string() }) }).safeParse(body);
    throw new VerifyEtError(response.status, error.data?.error.code);
  }
  return { status: response.status, body };
};

const digits = (value: string): string => value.replace(/\D/g, '');

/** 0911..., 251911... and +251911... are the same phone, so compare the last 9 digits. */
const isSameReceiver = (method: VerifyInput['method'], a: string, b: string): boolean =>
  method === 'telebirr'
    ? digits(a).length >= 9 && digits(a).slice(-9) === digits(b).slice(-9)
    : digits(a) !== '' && digits(a) === digits(b);

/**
 * Verify.ET compares the receiver with the account we send. It can also match another account that
 * is saved in our Verify.ET profile, so check which one it was. Null means we are not sure.
 */
const isOurAccount = (
  method: VerifyInput['method'],
  match: Receipt['settlementAccountMatch'],
  expected: string,
): boolean | null => {
  if (match.matched) {
    return isSameReceiver(method, match.matchedSettlementAccount ?? '', expected) || null;
  }
  return match.reason === 'candidate_account_mismatch' ? false : null;
};

const toResult = (item: unknown, input: VerifyInput, receiver: string): VerifyResult => {
  const outcome = outcomeSchema.safeParse(item);
  if (outcome.data?.status === 'not_found') return { outcome: 'not_found' };
  // `failed` can mean a wrong number, but also a problem at the bank.
  if (outcome.data?.status !== 'success' || !outcome.data.verified) return UNAVAILABLE;

  const parsed = receiptSchema.safeParse(item);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join('.'));
    // A verified payment we cannot read is a contract mismatch, not a provider hiccup: it silently
    // sends real money to review, so a human must fix the schema. Log it loudly.
    logger.error({ fields }, 'Verify.ET confirmed a payment, but fields are missing or unknown');
    return UNAVAILABLE;
  }
  const receipt = parsed.data;

  const ours = isOurAccount(input.method, receipt.settlementAccountMatch, receiver);
  if (ours === null) {
    logger.warn(
      { reason: receipt.settlementAccountMatch.reason },
      'Verify.ET could not say who received the payment',
    );
    return UNAVAILABLE;
  }
  if (!ours) return { outcome: 'wrong_receiver' };

  const amount = receipt.amount.toFixed(2);
  if (receipt.amount < Number(input.expected.minAmount)) {
    return { outcome: 'amount_too_low', foundAmount: amount };
  }
  const paidAt = new Date(receipt.timestamp);
  if (paidAt < input.expected.notBefore) return { outcome: 'too_early', paidAt };

  return {
    outcome: 'verified',
    amount,
    paidAt,
    ...(receipt.senderName ? { payerName: receipt.senderName } : {}),
    references: [receipt.referenceNumber, receipt.receiptNumber].filter(
      (value) => !!value,
    ) as string[],
  };
};

/** Wait for a queued check. `unclear` also means there was no time left. */
const waitUntilDone = async (
  requestId: string,
  pollMs: number,
  deadline: number,
): Promise<'completed' | 'not_found' | 'unclear'> => {
  let wait = pollMs;
  while (Date.now() + wait + NETWORK_MS < deadline) {
    await sleep(wait);
    const { body } = await call(`/api/verify/${encodeURIComponent(requestId)}`, deadline);
    const status = statusSchema.parse(body);
    if (status.data.status === 'not_found') return 'not_found';
    if (status.data.processingStatus === 'completed') return 'completed';
    if (status.data.processingStatus === 'failed') return 'unclear';
    wait = status.links?.pollAfterMs ?? wait;
  }
  return 'unclear';
};

const verify = async (input: VerifyInput): Promise<VerifyResult> => {
  const { account, phone } = input.expected.receiver;
  const receiver = input.method === 'telebirr' ? phone : account;
  if (!receiver) return UNAVAILABLE;

  const deadline = Date.now() + env.VERIFY_ET_TIMEOUT_MS - 200;
  // One key for all requests of this check, so sending it again cannot start a second one.
  const idempotencyKey = randomUUID();
  const submit = async () => {
    const waitMs = Math.max(
      0,
      Math.min(MAX_WAIT_MS[input.method], deadline - Date.now() - NETWORK_MS),
    );
    const { status, body } = await call(`/api/verify?waitMs=${Math.round(waitMs)}`, deadline, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({
        bank: input.method,
        reference: input.reference,
        settlementAccount: receiver,
        // Only an old FT reference needs the account, and Verify.ET wants the bare 13-digit number,
        // so strip any spacing from how it is configured. A Receipt ID works alone.
        ...(input.method === 'cbe' && isLegacyCbeReference(input.reference)
          ? { accountNumber: digits(receiver) }
          : {}),
      }),
    });
    return { queued: status === 202, ...submitSchema.parse(body) };
  };

  try {
    let answer = await submit();
    if (answer.queued) {
      const pollMs = answer.links?.pollAfterMs ?? DEFAULT_POLL_MS;
      const progress = answer.requestId
        ? await waitUntilDone(answer.requestId, pollMs, deadline)
        : 'unclear';
      if (progress === 'not_found') return { outcome: 'not_found' };
      // The status endpoint has no amount. The same key gives the full answer of the same check.
      if (progress === 'completed') answer = await submit();
    }
    if (answer.queued) {
      logger.warn({ requestId: answer.requestId }, 'Verify.ET did not finish in time');
      return UNAVAILABLE;
    }
    return toResult(answer.data[0] ?? answer.verification, input, receiver);
  } catch (error) {
    if (!(error instanceof VerifyEtError)) throw error; // The runner logs it and sends to review.
    // 401 and 403: wrong key. 402: no credits left. Someone must fix these, so log an error.
    const level = [401, 402, 403].includes(error.status) ? 'error' : 'warn';
    logger[level]({ status: error.status, code: error.code }, 'Verify.ET refused the request');
    return UNAVAILABLE;
  }
};

export const verifyEtVerifier: ManualPaymentVerifier = { verify };
