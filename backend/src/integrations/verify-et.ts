import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import { env } from '../config/env.js';
import logger from '../utils/logger.js';
import {
  isLegacyCbeReference,
  MANUAL_METHODS,
  type ExpectedReceiver,
  type ManualMethod,
  type ManualPaymentVerifier,
  type VerifyEvidence,
  type VerifyInput,
  type VerifyResult,
} from './payments/manual-verifier.js';

/**
 * Checks a manual bank or wallet transfer with Verify.ET (Doc 14 §14.10, docs/verify-et.md).
 *
 * Main rule: `not_found` and the other refusals are only for a clear answer. Whatever is unclear
 * becomes `provider_unavailable`, so an admin looks at it and the user does not pay twice (FR-68).
 */
const DEFAULT_BASE_URL = 'https://verify.et';
/** Time we keep for the network, so Verify.ET answers before we give up. */
const NETWORK_MS = 1_000;
const DEFAULT_POLL_MS = 1_500;
const DEFAULT_MAX_WAIT_MS = 8_000;
const CURRENCY = 'ETB';

/**
 * The longest wait Verify.ET accepts, per bank. CBE answers fast and refuses a longer wait; every
 * other bank takes the maximum. A bank that is not listed gets the maximum too.
 */
const MAX_WAIT_MS: Partial<Record<ManualMethod, number>> = { cbe: 5_000 };

/**
 * Fields Verify.ET needs on top of bank, reference and settlementAccount. One entry per bank that
 * needs one, so a bank with nothing special needs no entry and no branch.
 */
const EXTRA_FIELDS: Partial<
  Record<ManualMethod, (input: VerifyInput, receiver: ExpectedReceiver) => Record<string, string>>
> = {
  // Only an old FT reference needs a suffix: an FT number alone does not say which bank it belongs
  // to, so Verify.ET disambiguates by length — 8 digits of the receiving account means CBE. A
  // Receipt ID works alone.
  cbe: (input, receiver) =>
    isLegacyCbeReference(input.reference)
      ? { suffix: digits(receiver.value).slice(-8) }
      : ({} as Record<string, string>),
  // Bank of Abyssinia shares the FT reference space with CBE: the last five digits of the
  // receiving account both name the bank (5 digits means BOA) and identify the payment.
  boa: (_input, receiver) => ({ suffix: digits(receiver.value).slice(-5) }),
  // CBE Birr is a wallet: the receiving phone number goes in its own field as well.
  cbebirr: (_input, receiver) => ({ phone: receiver.value }),
};

/** The bank names Verify.ET knows, keyed by our method. Same spelling today, but ours to change. */
const BANK_BY_METHOD: Record<ManualMethod, string> = Object.fromEntries(
  MANUAL_METHODS.map((method) => [method, method]),
) as Record<ManualMethod, string>;

/** What we send instead of a bank when the universal router should detect it from the reference. */
const AUTO_BANK = 'auto';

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
  /** Which bank the universal router decided this reference belongs to. */
  bank: z.string().nullish(),
  /** Their duplicate signal: this reference was already confirmed on an earlier check. */
  previouslyVerified: z.boolean().nullish(),
  duplicate: z.boolean().nullish(),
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
    // Verify.ET's own explanation of the refusal. Their error body is `{ success, message }`, so a
    // validation change (a newly required field) lands here, not in `code`. Logged so the exact
    // reason is visible instead of a bare status.
    readonly detail: string | undefined,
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
    const parsed = z
      .object({
        message: z.string().optional(),
        error: z.object({ code: z.string() }).optional(),
      })
      .safeParse(body);
    throw new VerifyEtError(response.status, parsed.data?.error?.code, parsed.data?.message);
  }
  return { status: response.status, body };
};

const digits = (value: string): string => value.replace(/\D/g, '');

/** 0911..., 251911... and +251911... are the same phone, so compare the last 9 digits. */
const isSameReceiver = (kind: ExpectedReceiver['kind'], a: string, b: string): boolean =>
  kind === 'phone'
    ? digits(a).length >= 9 && digits(a).slice(-9) === digits(b).slice(-9)
    : digits(a) !== '' && digits(a) === digits(b);

/**
 * Verify.ET compares the receiver with the account we send. It can also match another account that
 * is saved in our Verify.ET profile, so check which one it was. Null means we are not sure.
 */
const isOurAccount = (
  receiver: ExpectedReceiver,
  match: Receipt['settlementAccountMatch'],
): boolean | null => {
  if (match.matched) {
    return isSameReceiver(receiver.kind, match.matchedSettlementAccount ?? '', receiver.value) || null;
  }
  return match.reason === 'candidate_account_mismatch' ? false : null;
};

const toResult = (item: unknown, input: VerifyInput, receiver: ExpectedReceiver): VerifyResult => {
  const outcome = outcomeSchema.safeParse(item);
  if (outcome.data?.status === 'not_found') {
    return { outcome: 'not_found', evidence: { receiverMatch: 'not_checked' } };
  }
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

  const references = [receipt.referenceNumber, receipt.receiptNumber].filter(
    (value): value is string => !!value,
  );
  const amount = receipt.amount.toFixed(2);
  const paidAt = new Date(receipt.timestamp);
  const ours = isOurAccount(receiver, receipt.settlementAccountMatch);
  const confirmedBefore = receipt.previouslyVerified ?? receipt.duplicate;

  // Everything the receipt told us, whatever we decide below. The admin review screen shows it
  // even for the answers that refuse or go to review, which is where it is needed most.
  const evidence: VerifyEvidence = {
    amountFound: amount,
    paidAt,
    receiverMatch: ours === null ? 'ambiguous' : ours ? 'matched' : 'mismatch',
    ...(references[0] ? { providerRef: references[0] } : {}),
    ...(receipt.senderName ? { payerName: receipt.senderName } : {}),
    ...(confirmedBefore === null || confirmedBefore === undefined ? {} : { confirmedBefore }),
  };

  if (ours === null) {
    logger.warn(
      { reason: receipt.settlementAccountMatch.reason },
      'Verify.ET could not say who received the payment',
    );
    return { ...UNAVAILABLE, evidence };
  }
  if (!ours) return { outcome: 'wrong_receiver', evidence };

  if (receipt.amount < Number(input.expected.minAmount)) {
    return { outcome: 'amount_too_low', foundAmount: amount, evidence };
  }
  if (paidAt < input.expected.notBefore) return { outcome: 'too_early', paidAt, evidence };

  return {
    outcome: 'verified',
    amount,
    paidAt,
    ...(receipt.senderName ? { payerName: receipt.senderName } : {}),
    references,
    evidence,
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
  const receiver = input.expected.receiver;
  if (!receiver) return UNAVAILABLE;

  const deadline = Date.now() + env.VERIFY_ET_TIMEOUT_MS - 200;
  // One key for all requests of this check, so sending it again cannot start a second one.
  const idempotencyKey = randomUUID();
  // The universal router works out the bank from the reference. The extras stay in the request:
  // they cost nothing when the router picks another bank, and a BOA or CBE Birr reference cannot
  // be checked without them.
  const bank = env.VERIFY_ET_UNIVERSAL_ROUTER ? AUTO_BANK : BANK_BY_METHOD[input.method];
  const extras = EXTRA_FIELDS[input.method]?.(input, receiver) ?? {};

  const submit = async () => {
    const waitMs = Math.max(
      0,
      Math.min(MAX_WAIT_MS[input.method] ?? DEFAULT_MAX_WAIT_MS, deadline - Date.now() - NETWORK_MS),
    );
    const { status, body } = await call(`/api/verify?waitMs=${Math.round(waitMs)}`, deadline, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
      // TODO(follow-up): a receipt image upload and a webhook for late answers attach here.
      body: JSON.stringify({
        bank,
        reference: input.reference,
        settlementAccount: receiver.value,
        ...extras,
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
      if (progress === 'not_found') {
        return { outcome: 'not_found', evidence: { receiverMatch: 'not_checked' } };
      }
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
    logger[level](
      { status: error.status, code: error.code, detail: error.detail },
      'Verify.ET refused the request',
    );
    return UNAVAILABLE;
  }
};

export const verifyEtVerifier: ManualPaymentVerifier = { verify };
