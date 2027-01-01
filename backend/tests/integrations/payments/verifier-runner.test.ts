import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../../../src/config/env.js';
import logger from '../../../src/utils/logger.js';
import {
  getManualVerifier,
  manualOnlyVerifier,
  maskReference,
  setManualVerifier,
  verifyManualPayment,
} from '../../../src/integrations/payments/verifier-runner.js';
import type { VerifyInput } from '../../../src/integrations/payments/manual-verifier.js';
import { verifyEtVerifier } from '../../../src/integrations/verify-et.js';
import { FakeManualPaymentVerifier } from '../../helpers/fake-verifier.js';

const input: VerifyInput = {
  method: 'cbe',
  reference: 'FT24345SECRET9876',
  expected: { minAmount: '450.00', receiver: { kind: 'account', value: '1000' }, notBefore: new Date() },
};
const unavailable = { outcome: 'provider_unavailable' };

describe('verifyManualPayment (FR-68)', () => {
  const fake = new FakeManualPaymentVerifier();
  const timeoutMs = env.VERIFY_ET_TIMEOUT_MS;

  beforeEach(() => {
    fake.clear();
    setManualVerifier(fake);
  });
  afterEach(() => {
    env.VERIFY_ET_TIMEOUT_MS = timeoutMs;
    setManualVerifier(null);
    vi.restoreAllMocks();
  });

  it('passes the input on and returns the answer', async () => {
    const paidAt = new Date();
    fake.scriptVerified('450.00', paidAt, 'Abebe');

    await expect(verifyManualPayment(input)).resolves.toEqual({
      outcome: 'verified',
      amount: '450.00',
      paidAt,
      payerName: 'Abebe',
    });
    expect(fake.records).toEqual([input]);
  });

  it('stops waiting after the timeout (TC-48)', async () => {
    env.VERIFY_ET_TIMEOUT_MS = 20;
    fake.scriptSlow(200);
    await expect(verifyManualPayment(input)).resolves.toEqual(unavailable);
  });

  it.each([
    ['an unknown outcome', { outcome: 'success' }],
    ['a missing amount', { outcome: 'verified', paidAt: new Date() }],
    ['an amount that is not money', { outcome: 'verified', amount: '-1', paidAt: new Date() }],
    ['a bad date', { outcome: 'verified', amount: '450.00', paidAt: new Date('nope') }],
    ['nothing', undefined],
  ])('treats %s as unavailable (TC-49)', async (_name, answer) => {
    setManualVerifier({ verify: async () => answer as never });
    await expect(verifyManualPayment(input)).resolves.toEqual(unavailable);
  });

  it('hides errors and never logs the full reference or the provider message (TC-56)', async () => {
    const warn = vi.spyOn(logger, 'warn');
    setManualVerifier({
      verify: async () => {
        throw new Error(`bad key abc for ${input.reference}`);
      },
    });

    await expect(verifyManualPayment(input)).resolves.toEqual(unavailable);

    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain('***9876');
    expect(logged).not.toContain(input.reference);
    expect(logged).not.toContain('bad key');
  });

  it('sends payments to review when no provider is connected', async () => {
    setManualVerifier(null);
    expect(getManualVerifier()).toBe(manualOnlyVerifier);
    await expect(verifyManualPayment(input)).resolves.toEqual(unavailable);
  });

  it.each([
    ['verify_et', 'key', verifyEtVerifier],
    ['verify_et', undefined, manualOnlyVerifier],
    ['manual_only', 'key', manualOnlyVerifier],
  ] as const)('PAYMENT_VERIFIER=%s with key %s picks the right verifier', (mode, key, expected) => {
    setManualVerifier(null);
    const before = { PAYMENT_VERIFIER: env.PAYMENT_VERIFIER, VERIFY_ET_API_KEY: env.VERIFY_ET_API_KEY };
    Object.assign(env, { PAYMENT_VERIFIER: mode, VERIFY_ET_API_KEY: key });
    try {
      expect(getManualVerifier()).toBe(expected);
    } finally {
      Object.assign(env, before);
    }
  });

  it('masks a reference', () => {
    expect(maskReference('ABCDEF1234')).toBe('***1234');
  });
});
