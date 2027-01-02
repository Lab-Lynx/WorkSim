import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../../src/config/env.js';
import type { VerifyInput } from '../../src/integrations/payments/manual-verifier.js';
import {
  setManualVerifier,
  verifyManualPayment,
} from '../../src/integrations/payments/verifier-runner.js';
import { verifyEtVerifier } from '../../src/integrations/verify-et.js';
import logger from '../../src/utils/logger.js';

// The answers below follow the examples on https://verify.et/docs/api (read 2026-12-23).
const API_KEY = 'VERIFY_BANK_ET_test_only';
const ACCOUNT = '1000303997441';
const REFERENCE = 'fHCxyExampleRcpt1';
const REQUEST_ID = '550e8400-e29b-41d4-a716-446655440000';
const unavailable = { outcome: 'provider_unavailable' };

const cbe: VerifyInput = {
  method: 'cbe',
  reference: REFERENCE,
  expected: {
    minAmount: '450.00',
    receiver: { kind: 'account', value: ACCOUNT },
    notBefore: new Date('2026-02-20T11:00:00.000Z'),
  },
};
const telebirr: VerifyInput = {
  ...cbe,
  method: 'telebirr',
  reference: 'DET8FJGUJ4',
  expected: { ...cbe.expected, receiver: { kind: 'phone', value: '+251939080897' } },
};

const match = { matched: true, matchedSettlementAccount: ACCOUNT, reason: 'receiver_suffix_matches' };
const receipt = {
  bank: 'cbe',
  status: 'success',
  verified: true,
  amount: 450,
  currency: 'ETB',
  senderName: 'Abebe Bikila',
  receiverAccount: '1****7441',
  referenceNumber: 'FT26EXAMPLE1',
  receiptNumber: REFERENCE,
  timestamp: '2026-02-20T12:00:00.000Z',
  settlementAccountMatch: match,
};
/** What the receipt above proves, whatever the outcome. Saved on the attempt row for an admin. */
const evidence = {
  amountFound: '450.00',
  paidAt: new Date(receipt.timestamp),
  receiverMatch: 'matched',
  providerRef: 'FT26EXAMPLE1',
  payerName: 'Abebe Bikila',
};
const verified = {
  outcome: 'verified',
  amount: '450.00',
  paidAt: new Date(receipt.timestamp),
  payerName: 'Abebe Bikila',
  references: ['FT26EXAMPLE1', REFERENCE],
  evidence,
};
const notFound = { outcome: 'not_found', evidence: { receiverMatch: 'not_checked' } };

const reply = (status: number, body: unknown) => () =>
  Promise.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }));
const done = (item: unknown) => reply(200, { success: true, data: [item], requestId: REQUEST_ID });
const queued = reply(202, {
  success: true,
  data: [],
  requestId: REQUEST_ID,
  verification: { processingStatus: 'queued', status: 'pending', verified: false },
  links: { pollAfterMs: 5 },
});
const progress = (processingStatus: string, status = 'pending') =>
  reply(200, { success: true, data: { processingStatus, status } });

describe('Verify.ET adapter (TC-54, TC-55, TC-56)', () => {
  const before = { ...env };
  const fetchMock = vi.fn<typeof fetch>();
  const logs = (['info', 'warn', 'error'] as const).map((level) => vi.spyOn(logger, level));

  const answer = (...replies: (() => Promise<Response>)[]) =>
    replies.forEach((next) => fetchMock.mockImplementationOnce(next));
  const request = (index = 0) => {
    const [url, init] = fetchMock.mock.calls[index]!;
    return {
      url: new URL(String(url)),
      init: init!,
      headers: init!.headers as Record<string, string>,
      body: init!.body ? JSON.parse(String(init!.body)) : undefined,
    };
  };

  beforeEach(() => {
    Object.assign(env, {
      PAYMENT_VERIFIER: 'verify_et',
      VERIFY_ET_API_KEY: API_KEY,
      VERIFY_ET_BASE_URL: undefined,
      VERIFY_ET_TIMEOUT_MS: 8_000,
    });
    setManualVerifier(null);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    logs.forEach((log) => log.mockClear());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.assign(env, before);
  });

  it('sends the key, an idempotency key and our account, and reads a paid receipt', async () => {
    answer(done(receipt));

    await expect(verifyEtVerifier.verify(cbe)).resolves.toEqual(verified);

    const { url, init, headers, body } = request();
    expect(url.origin + url.pathname).toBe('https://verify.et/api/verify');
    expect(Number(url.searchParams.get('waitMs'))).toBe(5_000);
    expect(init).toMatchObject({ method: 'POST', redirect: 'error' });
    expect(headers['x-api-key']).toBe(API_KEY);
    expect(headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/);
    expect(body).toEqual({ bank: 'cbe', reference: REFERENCE, settlementAccount: ACCOUNT });
  });

  it('uses a new idempotency key for every check', async () => {
    answer(done(receipt), done(receipt));
    await verifyEtVerifier.verify(cbe);
    await verifyEtVerifier.verify(cbe);
    expect(request(0).headers['Idempotency-Key']).not.toBe(request(1).headers['Idempotency-Key']);
  });

  it('sends the eight digit suffix for an old CBE reference', async () => {
    answer(done(receipt));
    await verifyEtVerifier.verify({ ...cbe, reference: 'FT24345ABCDE' });
    expect(request().body.suffix).toBe(ACCOUNT.slice(-8));
  });

  it('checks Telebirr by phone number, whatever way it is written', async () => {
    answer(
      done({
        ...receipt,
        settlementAccountMatch: { ...match, matchedSettlementAccount: '0939080897' },
      }),
    );
    await expect(verifyEtVerifier.verify(telebirr)).resolves.toMatchObject({ outcome: 'verified' });
    expect(request().body).toEqual({
      bank: 'telebirr',
      reference: 'DET8FJGUJ4',
      settlementAccount: '+251939080897',
    });
    // Up to 8 s is allowed, but we must be back before our own 8 s limit.
    const waitMs = Number(request().url.searchParams.get('waitMs'));
    expect(waitMs).toBeGreaterThan(5_000);
    expect(waitMs).toBeLessThan(7_000);
  });

  it('uses the base URL from the settings', async () => {
    env.VERIFY_ET_BASE_URL = 'https://verifier.example/';
    answer(done(receipt));
    await verifyEtVerifier.verify(cbe);
    expect(request().url.href).toMatch(/^https:\/\/verifier\.example\/api\/verify\?/);
  });

  it.each([
    ['not found', { status: 'not_found', verified: false }, notFound],
    [
      'amount too low',
      { ...receipt, amount: '449.99' },
      {
        outcome: 'amount_too_low',
        foundAmount: '449.99',
        evidence: { ...evidence, amountFound: '449.99' },
      },
    ],
    [
      'paid before the intent',
      { ...receipt, timestamp: '2026-02-20T10:59:59.000Z' },
      {
        outcome: 'too_early',
        paidAt: new Date('2026-02-20T10:59:59.000Z'),
        evidence: { ...evidence, paidAt: new Date('2026-02-20T10:59:59.000Z') },
      },
    ],
    [
      'another receiver',
      { ...receipt, settlementAccountMatch: { matched: false, reason: 'candidate_account_mismatch' } },
      {
        outcome: 'wrong_receiver',
        evidence: { ...evidence, receiverMatch: 'mismatch' },
      },
    ],
  ])('refuses: %s', async (_name, item, expected) => {
    answer(done(item));
    await expect(verifyEtVerifier.verify(cbe)).resolves.toEqual(expected);
  });

  it('reads the summary when there is no result item', async () => {
    answer(reply(200, { data: [], verification: { status: 'not_found', verified: false } }));
    await expect(verifyEtVerifier.verify(cbe)).resolves.toEqual(notFound);
  });

  it.each([
    ['the check failed', { ...receipt, status: 'failed', verified: false }],
    ['success without verified', { ...receipt, verified: false }],
    ['no amount', { ...receipt, amount: null }],
    ['another currency', { ...receipt, currency: 'USD' }],
    ['no time', { ...receipt, timestamp: undefined }],
    ['a time without a zone', { ...receipt, timestamp: '2026-02-20T12:00:00' }],
    ['no receiver check', { ...receipt, settlementAccountMatch: undefined }],
    ['no result at all', undefined],
  ])('sends to review: %s', async (_name, item) => {
    answer(done(item));
    await expect(verifyEtVerifier.verify(cbe)).resolves.toEqual(unavailable);
  });

  it.each([
    [
      'a receiver that fits many accounts',
      {
        ...receipt,
        settlementAccountMatch: { matched: false, reason: 'ambiguous_registered_accounts' },
      },
    ],
    [
      'a match with another saved account',
      { ...receipt, settlementAccountMatch: { ...match, matchedSettlementAccount: '1000000000000' } },
    ],
    [
      'a match that hides the account',
      { ...receipt, settlementAccountMatch: { ...match, matchedSettlementAccount: '1****7441' } },
    ],
  ])(
    'sends to review, and keeps what the receipt said, when the receiver is unclear: %s',
    async (_name, item) => {
      answer(done(item));
      await expect(verifyEtVerifier.verify(cbe)).resolves.toEqual({
        outcome: 'provider_unavailable',
        evidence: { ...evidence, receiverMatch: 'ambiguous' },
      });
    },
  );

  it.each([
    [401, 'error'],
    [402, 'error'],
    [403, 'error'],
    [409, 'warn'],
    [422, 'warn'],
    [429, 'warn'],
    [500, 'warn'],
    [503, 'warn'],
  ] as const)('status %i goes to review and is logged as %s', async (status, level) => {
    answer(reply(status, { success: false, message: REFERENCE, error: { code: 'SOME_CODE' } }));
    await expect(verifyManualPayment(cbe)).resolves.toEqual(unavailable);
    expect(logger[level]).toHaveBeenCalledWith(
      expect.objectContaining({ status, code: 'SOME_CODE', detail: REFERENCE }),
      'Verify.ET refused the request',
    );
  });

  it('logs Verify.ET\u2019s message when the error body carries no code', async () => {
    // The real refusal shape is `{ success, message, data }` with no `error.code`, so the reason
    // only survives if we read `message`. Regression for the FT-suffix outage.
    const message = 'FT references require `suffix` to disambiguate provider: 8 digits for CBE.';
    answer(reply(422, { success: false, message, data: [] }));
    await expect(verifyManualPayment(cbe)).resolves.toEqual(unavailable);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ status: 422, code: undefined, detail: message }),
      'Verify.ET refused the request',
    );
  });

  it('does not ask when our own account is not configured', async () => {
    await expect(
      verifyEtVerifier.verify({ ...cbe, expected: { ...cbe.expected, receiver: null } }),
    ).resolves.toEqual(unavailable);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  describe('a queued check (202)', () => {
    it('waits, then asks again with the same idempotency key', async () => {
      answer(queued, progress('running'), progress('completed', 'success'), done(receipt));

      await expect(verifyEtVerifier.verify(cbe)).resolves.toEqual(verified);

      expect(request(1).url.pathname).toBe(`/api/verify/${REQUEST_ID}`);
      expect(request(1).headers['x-api-key']).toBe(API_KEY);
      expect(request(3).headers['Idempotency-Key']).toBe(request(0).headers['Idempotency-Key']);
      expect(request(3).body).toEqual(request(0).body);
    });

    it('knows "not found" without asking again', async () => {
      answer(queued, progress('completed', 'not_found'));
      await expect(verifyEtVerifier.verify(cbe)).resolves.toEqual(notFound);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it.each([
      ['the check fails', [queued, progress('failed', 'failed')]],
      ['the second answer is still queued', [queued, progress('completed', 'success'), queued]],
      ['there is no request id', [reply(202, { data: [] })]],
    ])('goes to review when %s', async (_name, replies) => {
      answer(...replies);
      await expect(verifyEtVerifier.verify(cbe)).resolves.toEqual(unavailable);
      expect(fetchMock).toHaveBeenCalledTimes(replies.length);
    });

    it('stops before our own time limit', async () => {
      env.VERIFY_ET_TIMEOUT_MS = 1_300;
      fetchMock.mockImplementation(progress('running'));
      answer(queued);
      const start = Date.now();
      await expect(verifyEtVerifier.verify(cbe)).resolves.toEqual(unavailable);
      expect(Date.now() - start).toBeLessThan(1_300);
    });
  });


  describe('all nine banks (Doc 14 §14.10)', () => {
    const accountFor = (method: string) =>
      (['telebirr', 'mpesa', 'cbebirr', 'kaafiebirr'] as string[]).includes(method)
        ? ({ kind: 'phone', value: '+251939080897' } as const)
        : ({ kind: 'account', value: ACCOUNT } as const);

    it.each([
      'cbe',
      'telebirr',
      'mpesa',
      'dashen',
      'boa',
      'cbebirr',
      'awash',
      'siinqee',
      'kaafiebirr',
    ] as const)('sends %s as its own bank and reads the receipt back', async (method) => {
      const receiver = accountFor(method);
      answer(
        done({
          ...receipt,
          bank: method,
          settlementAccountMatch: { ...match, matchedSettlementAccount: receiver.value },
        }),
      );

      const result = await verifyEtVerifier.verify({
        ...cbe,
        method,
        expected: { ...cbe.expected, receiver },
      });

      expect(result.outcome).toBe('verified');
      expect(request().body).toMatchObject({ bank: method, settlementAccount: receiver.value });
    });

    it('sends the five digit suffix for Bank of Abyssinia', async () => {
      answer(done(receipt));
      await verifyEtVerifier.verify({ ...cbe, method: 'boa' });
      expect(request().body.suffix).toBe(ACCOUNT.slice(-5));
    });

    it('sends the wallet phone for CBE Birr', async () => {
      const receiver = { kind: 'phone', value: '+251939080897' } as const;
      answer(
        done({
          ...receipt,
          settlementAccountMatch: { ...match, matchedSettlementAccount: receiver.value },
        }),
      );
      await verifyEtVerifier.verify({
        ...cbe,
        method: 'cbebirr',
        expected: { ...cbe.expected, receiver },
      });
      expect(request().body).toMatchObject({ phone: receiver.value, settlementAccount: receiver.value });
    });

    it('sends no extra fields for a bank that needs none', async () => {
      answer(done(receipt));
      await verifyEtVerifier.verify({ ...cbe, method: 'awash' });
      expect(request().body).toEqual({
        bank: 'awash',
        reference: REFERENCE,
        settlementAccount: ACCOUNT,
      });
    });
  });

  describe('the universal router', () => {
    beforeEach(() => {
      env.VERIFY_ET_UNIVERSAL_ROUTER = true;
    });

    it('lets Verify.ET work out the bank from the reference', async () => {
      answer(done({ ...receipt, bank: 'dashen' }));

      await expect(
        verifyEtVerifier.verify({ ...cbe, method: 'dashen' }),
      ).resolves.toMatchObject({ outcome: 'verified' });

      expect(request().body.bank).toBe('auto');
    });

    it('still sends the fields a detected bank would need', async () => {
      answer(done(receipt));
      await verifyEtVerifier.verify({ ...cbe, method: 'boa' });
      expect(request().body).toMatchObject({ bank: 'auto', suffix: ACCOUNT.slice(-5) });
    });

    it('judges the receiver the same way, whoever routed it', async () => {
      answer(
        done({
          ...receipt,
          bank: 'siinqee',
          settlementAccountMatch: { matched: false, reason: 'candidate_account_mismatch' },
        }),
      );
      await expect(verifyEtVerifier.verify({ ...cbe, method: 'siinqee' })).resolves.toMatchObject({
        outcome: 'wrong_receiver',
      });
    });
  });

  it.each([
    ['previouslyVerified', { ...receipt, previouslyVerified: true }],
    ['duplicate', { ...receipt, duplicate: true }],
  ])('records the duplicate signal from %s', async (_name, item) => {
    answer(done(item));
    await expect(verifyEtVerifier.verify(cbe)).resolves.toMatchObject({
      evidence: { confirmedBefore: true },
    });
  });

  it('TC-55: gives up on a provider that never answers', async () => {
    env.VERIFY_ET_TIMEOUT_MS = 250;
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason));
        }),
    );
    await expect(verifyManualPayment(cbe)).resolves.toEqual(unavailable);
    expect(request().init.signal!.aborted).toBe(true);
  });

  it.each([
    ['a network error', () => Promise.reject(new TypeError(`failed ${REFERENCE} ${API_KEY}`))],
    ['an answer that is not JSON', reply(200, `<html>${REFERENCE}</html>`)],
    ['an answer with missing fields', done({ ...receipt, amount: null })],
    ['a good answer', done(receipt)],
  ])('TC-56: never logs the full reference, the key or the payer: %s', async (_name, next) => {
    answer(next);
    await verifyManualPayment(cbe);
    const text = JSON.stringify(logs.flatMap((log) => log.mock.calls));
    expect(text).toContain('***cpt1');
    for (const secret of [REFERENCE, API_KEY, ACCOUNT, 'Abebe', 'FT26EXAMPLE1']) {
      expect(text).not.toContain(secret);
    }
  });
});
