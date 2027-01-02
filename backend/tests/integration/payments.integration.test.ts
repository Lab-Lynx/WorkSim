import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { inspect } from 'node:util';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Prisma } from '@prisma/client';
import app from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';
import { setManualVerifier } from '../../src/integrations/payments/verifier-runner.js';
import { emailProvider, setEmailProvider } from '../../src/services/email.service.js';
import { generateAccessToken } from '../../src/utils/jwt.js';
import logger from '../../src/utils/logger.js';
import { FakeEmailProvider, FakeManualPaymentVerifier } from '../helpers/index.js';
import { resetIpRateLimits } from '../helpers/rate-limits.js';

/**
 * The CBE and Telebirr pass from start to end, on a real database, with a fake verifier and a fake
 * mailer (Doc 17 §17.4, TC-27 to TC-60 and TC-67). TC-41 (format) and TC-68 (money) are unit tests.
 */
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const PASS_MS = 30 * DAY;
const SETTINGS = {
  PASS_PRICE_ETB: 450,
  PASS_DURATION_DAYS: 30,
  PAYMENT_CBE_ACCOUNT_NUMBER: '1000123456789',
  PAYMENT_CBE_ACCOUNT_NAME: 'WorkSim CBE',
  PAYMENT_TELEBIRR_NUMBER: '0911000000',
  PAYMENT_TELEBIRR_NAME: 'WorkSim Telebirr',
  SUPPORT_EMAIL: 'support@example.com',
};

type Json = {
  message: string;
  code?: string;
  data: {
    intent:
      | {
          id: string;
          code: string;
          method: string;
          amount: string;
          status: string;
          expiresAt: string;
          payee: { name: string; account: string } | null;
        }
      | null;
    payment: { id: string; status: string } & Record<string, unknown>;
    payments: { id: string; provider: string; status: string; amount: string }[];
    subscription: { currentPeriodEnd: string; status: string };
    items: { id: string; reference: string; user: { email: string } }[];
    methods: {
      method: string;
      enabled: boolean;
      payee: { name: string; account: string } | null;
      accounts: { id: string | null; label: string | null; holderName: string; value: string }[];
    }[];
    accounts: Record<string, unknown>[];
    account: Record<string, unknown>;
    nextCursor: string | null;
  } & Record<string, unknown>;
};

describe('payments (pass)', () => {
  const original = { ...env };
  const originalSend = emailProvider.send;
  const verifier = new FakeManualPaymentVerifier();
  const mailer = new FakeEmailProvider();
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    Object.assign(env, original);
    setManualVerifier(null);
    emailProvider.send = originalSend;
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    Object.assign(env, original, SETTINGS);
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "PaymentAttempt", "Payment", "PayeeAccount", "Subscription", "AuditLog", "Ticket", "User" CASCADE',
    );
    await resetIpRateLimits();
    verifier.clear();
    // Later than any intent, so the time check passes unless a test wants it to fail.
    verifier.scriptVerified('450.00', new Date(Date.now() + HOUR));
    setManualVerifier(verifier);
    mailer.clear();
    setEmailProvider({ send: (payload) => mailer.send(payload) });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const createUser = async (role = 'user') =>
    prisma.user.create({
      data: {
        // Matches the fake verifier's payer name so manual verification auto-activates (M8).
        name: 'Test Student',
        email: `${randomUUID()}@example.com`,
        passwordHash: 'x',
        role,
        emailVerifiedAt: new Date(),
      },
    });
  type User = Awaited<ReturnType<typeof createUser>>;

  const api = async (user: User, method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown) => {
    const response = await fetch(baseUrl + path, {
      method,
      headers: {
        Cookie: `accessToken=${generateAccessToken({ id: user.id, role: user.role })}`,
        Origin: env.CLIENT_URL,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, json: (await response.json()) as Json };
  };

  const openIntent = async (user: User, method = 'cbe') => {
    const { json } = await api(user, 'POST', '/payments/intents', { method });
    return json.data.intent!;
  };
  const verify = (user: User, intentId: string, reference = 'FT12345678') =>
    api(user, 'POST', `/payments/intents/${intentId}/verify`, { reference });
  const stored = (id: string) => prisma.payment.findUniqueOrThrow({ where: { id } });
  const outcomes = async (userId: string) =>
    (await prisma.paymentAttempt.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } })).map(
      (row) => row.outcome,
    );
  const passes = (userId: string) => prisma.subscription.findMany({ where: { userId } });
  const createPass = (userId: string, endsInMs: number, data: Partial<Prisma.SubscriptionUncheckedCreateInput> = {}) =>
    prisma.subscription.create({
      data: { userId, status: 'active', currentPeriodEnd: new Date(Date.now() + endsInMs), ...data },
    });
  /** A finished or waiting manual payment of some user that holds this reference. */
  const createManual = (userId: string, data: Partial<Prisma.PaymentUncheckedCreateInput> = {}) =>
    prisma.payment.create({
      data: {
        userId,
        provider: 'manual_cbe',
        intentCode: `T-${randomUUID().slice(0, 8)}`,
        expiresAt: new Date(Date.now() + HOUR),
        amount: '450.00',
        currency: 'ETB',
        ...data,
      },
    });
  /** Every bank and wallet the billing page offers, in the order the API lists them. */
  const METHODS = [
    'cbe',
    'telebirr',
    'mpesa',
    'dashen',
    'boa',
    'cbebirr',
    'awash',
    'siinqee',
    'kaafiebirr',
  ];
  const closedMethod = (method: string) => ({ method, enabled: false, payee: null, accounts: [] });
  const createAccount = (data: Partial<Prisma.PayeeAccountUncheckedCreateInput> = {}) =>
    prisma.payeeAccount.create({
      data: {
        provider: 'manual_boa',
        kind: 'account',
        value: '1000303997441',
        holderName: 'WorkSim Receiver',
        ...data,
      },
    });
  const near = (actual: Date | string, expectedMs: number) =>
    expect(Math.abs(new Date(actual).getTime() - expectedMs)).toBeLessThan(60_000);

  describe('payment info (EP-35)', () => {
    it('TC-27: returns price, length, free tickets and only configured methods as enabled', async () => {
      Object.assign(env, { PAYMENT_TELEBIRR_NAME: undefined });
      const user = await createUser();

      const { status, json } = await api(user, 'GET', '/payments/info');

      expect(status).toBe(200);
      expect(json.data).toEqual({
        price: '450.00',
        currency: 'ETB',
        durationDays: 30,
        freeTicketsTotal: 3,
        freeTicketsUsed: 0,
        methods: [
          {
            method: 'cbe',
            enabled: true,
            payee: { name: 'WorkSim CBE', account: '1000123456789' },
            // No row yet, so the environment account stands in and has no id to pick.
            accounts: [
              { id: null, label: null, holderName: 'WorkSim CBE', value: '1000123456789' },
            ],
          },
          ...METHODS.filter((method) => method !== 'cbe').map(closedMethod),
        ],
        supportEmail: 'support@example.com',
        activePassEndsAt: null,
      });
    });

    it('lists every bank we take, in one fixed order', async () => {
      const user = await createUser();
      const { json } = await api(user, 'GET', '/payments/info');
      expect(json.data.methods!.map((entry) => entry.method)).toEqual(METHODS);
    });

    it('offers the accounts an admin set up, newest bank included', async () => {
      const user = await createUser();
      const main = await createAccount({ provider: 'manual_boa', label: 'Main' });
      await createAccount({ provider: 'manual_boa', value: '2000', label: 'Off', enabled: false });

      const { json } = await api(user, 'GET', '/payments/info');

      const boa = json.data.methods!.find((entry) => entry.method === 'boa')!;
      expect(boa).toEqual({
        method: 'boa',
        enabled: true,
        payee: { name: 'WorkSim Receiver', account: '1000303997441' },
        accounts: [
          { id: main.id, label: 'Main', holderName: 'WorkSim Receiver', value: '1000303997441' },
        ],
      });
    });

    it('prefers the accounts in the database over the ones in the environment', async () => {
      const user = await createUser();
      const stored = await createAccount({ provider: 'manual_cbe', value: '9000000000001', label: 'New' });

      const { json } = await api(user, 'GET', '/payments/info');

      const cbe = json.data.methods!.find((entry) => entry.method === 'cbe')!;
      expect(cbe.accounts).toEqual([
        { id: stored.id, label: 'New', holderName: 'WorkSim Receiver', value: '9000000000001' },
      ]);
    });

    it('shows the end of the active pass, and offers nothing while no price is set', async () => {
      Object.assign(env, { PASS_PRICE_ETB: undefined });
      const user = await createUser();
      const pass = await createPass(user.id, 5 * DAY);

      const { json } = await api(user, 'GET', '/payments/info');

      expect(json.data.activePassEndsAt).toBe(pass.currentPeriodEnd.toISOString());
      expect(json.data.price).toBeNull();
      expect(json.data.methods).toEqual(METHODS.map(closedMethod));
      expect((await api(user, 'POST', '/payments/intents', { method: 'cbe' })).json.code).toBe('PROVIDER_DISABLED');
    });
  });

  describe('intents (EP-36, EP-38)', () => {
    it('TC-28: creates an intent with a code, the price and a 48 hour expiry', async () => {
      const user = await createUser();
      const { status, json } = await api(user, 'POST', '/payments/intents', { method: 'cbe' });

      expect(status).toBe(201);
      expect(json.data.intent).toEqual({
        id: expect.any(String),
        code: expect.stringMatching(/^WS-[2-9A-HJKMNP-Z]{6}$/),
        method: 'cbe',
        amount: '450.00',
        currency: 'ETB',
        status: 'pending',
        expiresAt: expect.any(String),
        payee: { name: 'WorkSim CBE', account: '1000123456789' },
      });
      near(json.data.intent!.expiresAt, Date.now() + 48 * HOUR);
      expect((await api(user, 'GET', '/payments/intents/current')).json.data.intent).toEqual(json.data.intent);
    });

    it('TC-29: the same method again returns the same intent with 200', async () => {
      const user = await createUser();
      const first = await openIntent(user);
      const again = await api(user, 'POST', '/payments/intents', { method: 'cbe' });
      expect(again.status).toBe(200);
      expect(again.json.data.intent).toEqual(first);
    });

    it('TC-30: another method closes the old intent and opens a new one', async () => {
      const user = await createUser();
      const old = await openIntent(user, 'cbe');
      const next = await api(user, 'POST', '/payments/intents', { method: 'telebirr' });

      expect(next.status).toBe(201);
      expect(next.json.data.intent).toMatchObject({
        method: 'telebirr',
        payee: { name: 'WorkSim Telebirr', account: '0911000000' },
      });
      expect((await stored(old.id)).status).toBe('expired');
    });

    it('TC-31: requests at the same moment leave exactly one open intent', async () => {
      const user = await createUser();
      const answers = await Promise.all(
        Array.from({ length: 5 }, () => api(user, 'POST', '/payments/intents', { method: 'cbe' })),
      );

      expect(answers.filter((answer) => answer.status === 201)).toHaveLength(1);
      expect(answers.filter((answer) => answer.status === 200)).toHaveLength(4);
      expect(new Set(answers.map((answer) => answer.json.data.intent!.id)).size).toBe(1);
      expect(await prisma.payment.count({ where: { userId: user.id } })).toBe(1);
    });

    it('an intent past its expiry is not returned, and a new one can be opened', async () => {
      const user = await createUser();
      const old = await openIntent(user);
      await prisma.payment.update({ where: { id: old.id }, data: { expiresAt: new Date(Date.now() - 1000) } });

      expect((await api(user, 'GET', '/payments/intents/current')).json.data.intent).toBeNull();
      expect((await stored(old.id)).status).toBe('expired');
      expect((await api(user, 'POST', '/payments/intents', { method: 'cbe' })).status).toBe(201);
    });

    it('refuses an unknown method and a method that is not configured', async () => {
      Object.assign(env, { PAYMENT_TELEBIRR_NUMBER: undefined });
      const user = await createUser();
      expect((await api(user, 'POST', '/payments/intents', { method: 'cash' })).status).toBe(400);
      const disabled = await api(user, 'POST', '/payments/intents', { method: 'telebirr' });
      expect([disabled.status, disabled.json.code]).toEqual([404, 'PROVIDER_DISABLED']);
    });

    it('TC-165: ignores price, status, provider and userId sent by the client', async () => {
      const user = await createUser();
      const other = await createUser();
      const { json } = await api(user, 'POST', '/payments/intents', {
        method: 'cbe',
        amount: '1.00',
        status: 'succeeded',
        provider: 'chapa',
        userId: other.id,
      });
      const row = await stored(json.data.intent!.id);
      expect(row).toMatchObject({ userId: user.id, status: 'pending', provider: 'manual_cbe' });
      expect(row.amount.toFixed(2)).toBe('450.00');
    });
  });

  describe('a verified payment (EP-37)', () => {
    it('TC-33: marks the payment, starts a 30 day pass and sends an email', async () => {
      const user = await createUser();
      const intent = await openIntent(user);

      const { status, json } = await verify(user, intent.id, ' ft12 345678 ');

      expect(status).toBe(200);
      expect(Object.keys(json.data).sort()).toEqual(['payment', 'subscription']);
      expect(json.data.payment.status).toBe('succeeded');
      expect(JSON.stringify(json)).not.toContain('FT12345678');
      near(json.data.subscription.currentPeriodEnd, Date.now() + PASS_MS);

      const [pass] = await passes(user.id);
      expect(pass).toMatchObject({ status: 'active', renewalReminderSentAt: null });
      expect(await stored(intent.id)).toMatchObject({
        status: 'succeeded',
        externalRef: 'FT12345678',
        payerName: 'Test Student',
        overpaidBy: null,
        subscriptionId: pass!.id,
      });
      expect(verifier.records[0]).toEqual({
        method: 'cbe',
        reference: 'FT12345678',
        expected: {
          minAmount: '450.00',
          receiver: { kind: 'account', value: '1000123456789', name: 'WorkSim CBE' },
          notBefore: (await stored(intent.id)).createdAt,
        },
      });
      expect(mailer.sent.map((mail) => [mail.to, mail.type])).toEqual([[user.email, 'payment_result']]);
    });

    it('TC-34: extends a running pass from its end and asks for a new reminder', async () => {
      const user = await createUser();
      const old = await createPass(user.id, 10 * DAY, { renewalReminderSentAt: new Date() });

      await verify(user, (await openIntent(user)).id);

      const all = await passes(user.id);
      expect(all).toHaveLength(1);
      expect(all[0]!.currentPeriodEnd.getTime()).toBe(old.currentPeriodEnd.getTime() + PASS_MS);
      expect(all[0]!.renewalReminderSentAt).toBeNull();
    });

    it('TC-35: starts from today when the last pass already ended', async () => {
      const user = await createUser();
      await createPass(user.id, -5 * DAY);
      const { json } = await verify(user, (await openIntent(user)).id);
      near(json.data.subscription.currentPeriodEnd, Date.now() + PASS_MS);
    });

    it('extends a canceled pass that is still running, also next to an old ended one', async () => {
      const user = await createUser();
      await createPass(user.id, -5 * DAY);
      const canceled = await createPass(user.id, 10 * DAY, { status: 'canceled', canceledAt: new Date() });
      const { json } = await verify(user, (await openIntent(user)).id);
      expect(new Date(json.data.subscription.currentPeriodEnd).getTime()).toBe(
        canceled.currentPeriodEnd.getTime() + PASS_MS,
      );
      expect(json.data.subscription.status).toBe('active');
    });

    it('TC-36: accepts an overpayment and stores the difference', async () => {
      verifier.scriptVerified('500.10', new Date(Date.now() + HOUR));
      const user = await createUser();
      const intent = await openIntent(user);
      expect((await verify(user, intent.id)).status).toBe(200);
      expect((await stored(intent.id)).overpaidBy?.toFixed(2)).toBe('50.10');
    });

    it('TC-51: a second verify does not extend the pass again', async () => {
      const user = await createUser();
      const intent = await openIntent(user);
      await verify(user, intent.id);
      const [before] = await passes(user.id);

      const again = await verify(user, intent.id, 'FT99999999');

      expect([again.status, again.json.code]).toEqual([409, 'INTENT_NOT_OPEN']);
      expect(await passes(user.id)).toEqual([before]);
    });

    it('two verify requests for one intent start one pass', async () => {
      const user = await createUser();
      const intent = await openIntent(user);
      const answers = await Promise.all([verify(user, intent.id), verify(user, intent.id)]);
      expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409]);
      expect(await passes(user.id)).toHaveLength(1);
      near((await passes(user.id))[0]!.currentPeriodEnd, Date.now() + PASS_MS);
    });

    it('two payments of one user at the same moment both add 30 days', async () => {
      const admin = await createUser('admin');
      const user = await createUser();
      const waiting = await Promise.all([
        createManual(user.id, { status: 'under_review', externalRef: 'FT11111111' }),
        createManual(user.id, { status: 'under_review', externalRef: 'FT22222222' }),
      ]);
      await Promise.all(waiting.map((row) => api(admin, 'POST', `/admin/payments/${row.id}/approve`)));
      const all = await passes(user.id);
      expect(all).toHaveLength(1);
      near(all[0]!.currentPeriodEnd, Date.now() + 2 * PASS_MS);
    });

    it('still counts when the user switches method during the check', async () => {
      const user = await createUser();
      const intent = await openIntent(user, 'cbe');
      setManualVerifier({
        verify: async (input) => {
          await openIntent(user, 'telebirr');
          return verifier.verify(input);
        },
      });
      expect((await verify(user, intent.id)).status).toBe(200);
      expect(await passes(user.id)).toHaveLength(1);
    });

    it('TC-54: a failing email does not undo the pass', async () => {
      mailer.setFail(true);
      const user = await createUser();
      expect((await verify(user, (await openIntent(user)).id)).status).toBe(200);
      expect(await passes(user.id)).toHaveLength(1);
    });

    it('TC-53: a database error during activation leaves payment and pass unchanged', async () => {
      const user = await createUser();
      const intent = await openIntent(user);
      await prisma.$executeRawUnsafe(
        `CREATE FUNCTION test_fail() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'test failure'; END $$ LANGUAGE plpgsql`,
      );
      await prisma.$executeRawUnsafe(
        'CREATE TRIGGER test_fail BEFORE INSERT ON "Subscription" FOR EACH ROW EXECUTE FUNCTION test_fail()',
      );
      try {
        expect((await verify(user, intent.id)).status).toBe(500);
      } finally {
        await prisma.$executeRawUnsafe('DROP FUNCTION test_fail() CASCADE');
      }

      expect(await stored(intent.id)).toMatchObject({ status: 'pending', externalRef: null });
      expect(await passes(user.id)).toEqual([]);
      expect(mailer.sent).toEqual([]);
      expect((await verify(user, intent.id)).status).toBe(200);
    });
  });

  describe('a payment that is refused (EP-37)', () => {
    it.each([
      ['TC-37', () => verifier.scriptAmountTooLow('300.00'), 'amount_too_low', '300.00 ETB'],
      ['TC-38', () => verifier.scriptWrongReceiver(), 'wrong_receiver', 'different account'],
      ['TC-39', () => verifier.scriptTooEarly(), 'too_early', 'before'],
      ['TC-40', () => verifier.scriptNotFound(), 'not_found', 'could not find'],
      ['low amount called verified', () => verifier.scriptVerified('449.99', new Date(Date.now() + HOUR)), 'amount_too_low', '449.99'],
      ['old transfer called verified', () => verifier.scriptVerified('450.00', new Date(Date.now() - HOUR)), 'too_early', 'before'],
    ])('%s: answers 422, stays pending and saves the attempt', async (_name, script, outcome, text) => {
      script();
      const user = await createUser();
      const intent = await openIntent(user);

      const { status, json } = await verify(user, intent.id);

      expect(status).toBe(422);
      expect(json.message).toContain(text);
      expect(await stored(intent.id)).toMatchObject({ status: 'pending', externalRef: null });
      expect(await outcomes(user.id)).toEqual([outcome]);
      expect(await passes(user.id)).toEqual([]);
    });

    it('one transfer with two numbers gives only one pass', async () => {
      const [first, second] = [await createUser(), await createUser()];
      const verified = {
        outcome: 'verified' as const,
        amount: '450.00',
        paidAt: new Date(Date.now() + 1000),
        payerName: 'Test Student',
        references: ['FT26055ABCDE', 'fHCxyExampleRcpt1'],
      };
      verifier.setResult(verified);
      const paid = await openIntent(first);
      expect((await verify(first, paid.id, 'fHCxyExampleRcpt1')).status).toBe(200);
      expect((await stored(paid.id)).externalRef).toBe('FT26055ABCDE');

      const intent = await openIntent(second);
      for (const reference of ['ft26055abcde', 'fHCxyExampleRcpt1']) {
        const { status, json } = await verify(second, intent.id, reference);
        expect([status, json.code]).toEqual([409, 'REFERENCE_ALREADY_USED']);
      }
      expect(verifier.records).toHaveLength(1);

      // A link or another spelling that only the provider can connect to the first payment.
      const { status, json } = await verify(second, intent.id, 'otherSpelling1');
      expect([status, json.code]).toEqual([409, 'REFERENCE_ALREADY_USED']);
      expect(await outcomes(second.id)).toEqual(Array(3).fill('already_claimed'));
      expect(await passes(second.id)).toEqual([]);
      expect((await stored(intent.id)).status).toBe('pending');
    });

    it('TC-41: a bad format answers 400 and is not counted', async () => {
      const user = await createUser();
      const { status, json } = await verify(user, (await openIntent(user)).id, 'ab-1');
      expect([status, json.code]).toEqual([400, 'INVALID_REFERENCE_FORMAT']);
      expect(await outcomes(user.id)).toEqual([]);
      expect(verifier.records).toEqual([]);
    });

    it('TC-50: an expired intent answers 409 and is closed', async () => {
      const user = await createUser();
      const intent = await openIntent(user);
      await prisma.payment.update({ where: { id: intent.id }, data: { expiresAt: new Date(Date.now() - 1) } });
      const { status, json } = await verify(user, intent.id);
      expect([status, json.code]).toEqual([409, 'INTENT_EXPIRED']);
      expect((await stored(intent.id)).status).toBe('expired');
    });

    it("TC-52: another user's intent, and a Chapa payment, answer 404", async () => {
      const owner = await createUser();
      const intent = await openIntent(owner);
      expect((await verify(await createUser(), intent.id)).status).toBe(404);
      const chapa = await prisma.payment.create({
        data: { userId: owner.id, chapaTxRef: randomUUID(), amount: '450', currency: 'ETB' },
      });
      expect((await verify(owner, chapa.id)).status).toBe(404);
    });
  });

  describe('attempt limits (FR-67)', () => {
    const seedAttempts = async (user: User, count: number, ageMs: number) => {
      const old = await createManual(user.id, { status: 'expired' });
      await prisma.paymentAttempt.createMany({
        data: Array.from({ length: count }, () => ({
          userId: user.id,
          paymentId: old.id,
          reference: 'OLD123456',
          outcome: 'not_found' as const,
          createdAt: new Date(Date.now() - ageMs),
        })),
      });
    };

    it('TC-42: the 6th try in one hour answers 429 with the wait time', async () => {
      const user = await createUser();
      await seedAttempts(user, 4, 10 * 60 * 1000);
      const intent = await openIntent(user);
      verifier.scriptNotFound();
      expect((await verify(user, intent.id)).status).toBe(422);

      const { status, json } = await verify(user, intent.id);

      expect([status, json.code]).toEqual([429, 'TOO_MANY_ATTEMPTS']);
      const seconds = Number(/(\d+) seconds/.exec(json.message)?.[1]);
      expect(seconds).toBeGreaterThan(2900);
      expect(seconds).toBeLessThanOrEqual(3000);
      expect(verifier.records).toHaveLength(1);
    });

    it('TC-43: the 21st try in one day answers 429, and older tries do not count', async () => {
      const blocked = await createUser();
      await seedAttempts(blocked, 20, 2 * HOUR);
      expect((await verify(blocked, (await openIntent(blocked)).id)).status).toBe(429);

      const free = await createUser();
      await seedAttempts(free, 20, 25 * HOUR);
      expect((await verify(free, (await openIntent(free)).id, 'FT87654321')).status).toBe(200);
    });

    it('requests at the same moment cannot go over the limit', async () => {
      const user = await createUser();
      const intent = await openIntent(user);
      verifier.scriptNotFound();
      const answers = await Promise.all(Array.from({ length: 8 }, () => verify(user, intent.id)));
      expect(answers.filter((answer) => answer.status === 422)).toHaveLength(5);
      expect(answers.filter((answer) => answer.status === 429)).toHaveLength(3);
      expect(verifier.records).toHaveLength(5);
    });
  });

  describe('one claim per reference (FR-65)', () => {
    it.each(['succeeded', 'under_review'] as const)(
      'TC-44, TC-45: a reference of a %s payment answers 409',
      async (status) => {
        await createManual((await createUser()).id, { status, externalRef: 'FT12345678' });
        const user = await createUser();
        const { status: code, json } = await verify(user, (await openIntent(user)).id, 'ft1234 5678');
        expect([code, json.code]).toEqual([409, 'REFERENCE_ALREADY_USED']);
        expect(await outcomes(user.id)).toEqual(['already_claimed']);
        expect(verifier.records).toEqual([]);
      },
    );

    it('TC-46: a reference of a rejected payment can be used again', async () => {
      await createManual((await createUser()).id, { status: 'rejected', externalRef: 'FT12345678' });
      const user = await createUser();
      expect((await verify(user, (await openIntent(user)).id)).status).toBe(200);
    });

    it.each([
      ['verified', 200],
      ['provider_unavailable', 202],
    ])('TC-47: two users with the same reference at once (%s): one wins', async (outcome, won) => {
      if (outcome === 'provider_unavailable') verifier.scriptUnavailable();
      // Both must pass the early check before either is saved.
      verifier.simulateDelayMs(150);
      const users = [await createUser(), await createUser()];
      const intents = await Promise.all(users.map((user) => openIntent(user)));

      const answers = await Promise.all(users.map((user, i) => verify(user, intents[i]!.id)));

      expect(answers.map((answer) => answer.status).sort()).toEqual([won, 409]);
      const loser = answers.findIndex((answer) => answer.status === 409);
      expect(answers[loser]!.json.code).toBe('REFERENCE_ALREADY_USED');
      expect(await outcomes(users[loser]!.id)).toEqual(['already_claimed']);
      expect(await passes(users[loser]!.id)).toEqual([]);
      expect((await stored(intents[loser]!.id)).status).toBe('pending');
    });
  });

  describe('provider problems (FR-68)', () => {
    it.each([
      ['TC-48 timeout', () => verifier.scriptSlow(300)],
      ['TC-49 server error', () => setManualVerifier({ verify: async () => { throw new Error('500'); } })],
      ['TC-49 malformed answer', () => setManualVerifier({ verify: async () => ({ ok: 1 }) as never })],
    ])('%s: answers 202 and waits for an admin', async (_name, script) => {
      Object.assign(env, { VERIFY_ET_TIMEOUT_MS: 50 });
      script();
      const user = await createUser();
      const intent = await openIntent(user);

      const { status, json } = await verify(user, intent.id);

      expect(status).toBe(202);
      expect(json.data.payment.status).toBe('under_review');
      expect(await stored(intent.id)).toMatchObject({ status: 'under_review', externalRef: 'FT12345678' });
      expect(await outcomes(user.id)).toEqual(['provider_unavailable']);
      expect(await passes(user.id)).toEqual([]);
      expect(mailer.sent).toHaveLength(1);
    });

    it('TC-56: logs show only the last 4 characters of a reference', async () => {
      const lines: unknown[] = [];
      for (const level of ['info', 'warn', 'error'] as const) {
        vi.spyOn(logger, level).mockImplementation((...args: unknown[]) => {
          // pino-http passes the raw request here and cleans it later. TC-168 checks that output.
          const [first] = args;
          if (typeof first !== 'object' || first === null || !('res' in first)) lines.push(args);
        });
      }
      verifier.scriptUnavailable();
      const user = await createUser();
      await verify(user, (await openIntent(user)).id, 'FTSECRET7777');
      const text = inspect(lines, { depth: 6 });
      expect(text).toContain('***7777');
      expect(text).not.toContain('FTSECRET7777');
    });
  });

  describe('admin review (EP-41 to EP-44)', () => {
    const waiting = async (externalRef = 'FT12345678', createdAt = new Date()) => {
      const user = await createUser();
      return { user, payment: await createManual(user.id, { status: 'under_review', externalRef, createdAt }) };
    };

    it('TC-57: approve starts the pass, emails the user and writes an audit row', async () => {
      const admin = await createUser('admin');
      const { user, payment } = await waiting();

      const { status, json } = await api(admin, 'POST', `/admin/payments/${payment.id}/approve`, { note: 'seen in bank' });

      expect(status).toBe(200);
      expect(json.data.payment.status).toBe('succeeded');
      near((await passes(user.id))[0]!.currentPeriodEnd, Date.now() + PASS_MS);
      expect(await stored(payment.id)).toMatchObject({ reviewedById: admin.id, reviewNote: 'seen in bank' });
      expect(mailer.sent.map((mail) => mail.to)).toEqual([user.email]);
      expect(await prisma.auditLog.findMany()).toEqual([
        expect.objectContaining({
          actorId: admin.id,
          action: 'payment.approve',
          targetType: 'payment',
          targetId: payment.id,
          note: 'seen in bank',
        }),
      ]);
    });

    it('TC-58: a second decision answers 409, also at the same moment', async () => {
      const admin = await createUser('admin');
      const { user, payment } = await waiting();
      const path = `/admin/payments/${payment.id}`;

      const both = await Promise.all([
        api(admin, 'POST', `${path}/approve`),
        api(admin, 'POST', `${path}/approve`),
      ]);
      const reject = await api(admin, 'POST', `${path}/reject`, { reason: 'too late' });

      expect(both.map((answer) => answer.status).sort()).toEqual([200, 409]);
      expect([reject.status, reject.json.code]).toEqual([409, 'ALREADY_DECIDED']);
      expect(await passes(user.id)).toHaveLength(1);
      expect(await prisma.auditLog.count()).toBe(1);
    });

    it('TC-59: reject needs a reason, emails the user and releases the reference', async () => {
      const admin = await createUser('admin');
      const { user, payment } = await waiting();
      const path = `/admin/payments/${payment.id}/reject`;
      for (const body of [undefined, {}, { reason: '    ab  ' }]) {
        expect((await api(admin, 'POST', path, body)).status).toBe(400);
      }

      expect((await api(admin, 'POST', path, { reason: 'No such transfer' })).status).toBe(200);

      expect(await stored(payment.id)).toMatchObject({ status: 'rejected', reviewNote: 'No such transfer' });
      expect(mailer.lastSent?.text).toContain('No such transfer');
      expect(await prisma.auditLog.findFirst()).toMatchObject({ action: 'payment.reject', note: 'No such transfer' });
      expect((await verify(user, (await openIntent(user)).id)).status).toBe(200);
    });

    it('a pending payment cannot be approved, and an unknown one answers 404', async () => {
      const admin = await createUser('admin');
      const intent = await openIntent(await createUser());
      expect((await api(admin, 'POST', `/admin/payments/${intent.id}/approve`)).json.code).toBe('ALREADY_DECIDED');
      expect((await api(admin, 'POST', `/admin/payments/${randomUUID()}/approve`)).status).toBe(404);
      expect((await api(admin, 'GET', `/admin/payments/${randomUUID()}`)).status).toBe(404);
      expect(await prisma.auditLog.count()).toBe(0);
    });

    it('EP-67: re-verify activates the pass when Verify.ET now confirms the payment', async () => {
      const admin = await createUser('admin');
      const { user, payment } = await waiting();
      verifier.scriptVerified('450.00', new Date(Date.now() + HOUR));

      const { status, json } = await api(admin, 'POST', `/admin/payments/${payment.id}/reverify`);

      expect(status).toBe(200);
      expect(json.data.state).toBe('verified');
      expect(json.data.payment.status).toBe('succeeded');
      expect(await passes(user.id)).toHaveLength(1);
      // It asked Verify.ET again, without the payer, using our own stored reference.
      expect(verifier.records).toHaveLength(1);
      expect(verifier.records[0]).toMatchObject({ reference: 'FT12345678' });
      expect(mailer.sent.map((mail) => mail.to)).toEqual([user.email]);
      expect(await prisma.auditLog.findFirst()).toMatchObject({
        actorId: admin.id,
        action: 'payment.reverify',
        targetId: payment.id,
      });
    });

    it('EP-67: re-verify leaves the payment in review when Verify.ET still cannot confirm it', async () => {
      const admin = await createUser('admin');
      const { user, payment } = await waiting();
      verifier.scriptUnavailable();

      const { status, json } = await api(admin, 'POST', `/admin/payments/${payment.id}/reverify`);

      expect(status).toBe(200);
      expect(json.data.state).toBe('under_review');
      expect(json.data.outcome).toBe('provider_unavailable');
      expect(await stored(payment.id)).toMatchObject({ status: 'under_review' });
      expect(await passes(user.id)).toHaveLength(0);
      // The re-check is still recorded, for the audit trail and the reviewer's attempt list.
      expect(await prisma.paymentAttempt.count({ where: { paymentId: payment.id } })).toBe(1);
      expect(await prisma.auditLog.findFirst()).toMatchObject({ action: 'payment.reverify' });
    });

    it('EP-67: re-verify refuses a payment that is not in review (409) and an unknown one (404)', async () => {
      const admin = await createUser('admin');
      const succeeded = await createManual((await createUser()).id, {
        status: 'succeeded',
        externalRef: 'FT99999999',
      });
      expect((await api(admin, 'POST', `/admin/payments/${succeeded.id}/reverify`)).json.code).toBe(
        'ALREADY_DECIDED',
      );
      expect((await api(admin, 'POST', `/admin/payments/${randomUUID()}/reverify`)).status).toBe(404);
      expect(verifier.records).toEqual([]);
    });

    it('lists payments newest first, page by page, with the full reference', async () => {
      const admin = await createUser('admin');
      const rows = [];
      for (const [i, ref] of ['REF000001', 'REF000002', 'REF000003'].entries()) {
        rows.push(await waiting(ref, new Date(Date.now() - (3 - i) * HOUR)));
      }
      await createManual((await createUser()).id, { status: 'succeeded', externalRef: 'REF000004' });

      const first = await api(admin, 'GET', '/admin/payments?limit=2');
      expect(first.json.data.items.map((item) => item.reference)).toEqual(['REF000003', 'REF000002']);
      expect(first.json.data.items[0]!.user.email).toBe(rows[2]!.user.email);
      const second = await api(admin, 'GET', `/admin/payments?limit=2&cursor=${first.json.data.nextCursor}`);
      expect(second.json.data.items.map((item) => item.reference)).toEqual(['REF000001']);
      expect(second.json.data.nextCursor).toBeNull();

      const done = await api(admin, 'GET', '/admin/payments?status=succeeded');
      expect(done.json.data.items.map((item) => item.reference)).toEqual(['REF000004']);
      for (const query of ['limit=51', 'limit=0', 'status=paid', "cursor=' OR 1=1"]) {
        expect((await api(admin, 'GET', `/admin/payments?${query}`)).status).toBe(400);
      }
    });

    it('shows one payment with its attempts', async () => {
      const admin = await createUser('admin');
      const user = await createUser();
      const intent = await openIntent(user);
      verifier.scriptUnavailable();
      await verify(user, intent.id);

      const { json } = await api(admin, 'GET', `/admin/payments/${intent.id}`);

      expect(json.data.payment).toMatchObject({
        id: intent.id,
        intentCode: intent.code,
        reference: 'FT12345678',
        user: { id: user.id, email: user.email },
        attempts: [expect.objectContaining({ reference: 'FT12345678', outcome: 'provider_unavailable' })],
      });
      expect(JSON.stringify(json)).not.toContain('passwordHash');
    });

    it('shows the account the money had to reach, and what the verifier reported', async () => {
      const admin = await createUser('admin');
      const user = await createUser();
      const account = await createAccount({
        provider: 'manual_cbe',
        value: '1000123456789',
        holderName: 'WorkSim CBE',
        label: 'Main',
      });
      const intent = await openIntent(user);
      verifier.scriptAmountTooLow('100.00');
      await verify(user, intent.id);

      const { json } = await api(admin, 'GET', `/admin/payments/${intent.id}`);

      expect(json.data.payment).toMatchObject({
        payeeAccount: {
          provider: 'manual_cbe',
          kind: 'account',
          value: '1000123456789',
          holderName: 'WorkSim CBE',
          label: 'Main',
        },
      });
      const [attempt] = (json.data.payment as unknown as { attempts: Record<string, unknown>[] })
        .attempts;
      expect(attempt).toMatchObject({
        outcome: 'amount_too_low',
        amountFound: '100.00',
        receiverMatch: 'matched',
      });
      expect(attempt).toHaveProperty('paidAt');
      expect(attempt).toHaveProperty('providerRef');
      expect(attempt).toHaveProperty('confirmedBefore');
      // The raw provider answer stays in the database, never in the response.
      expect(attempt).not.toHaveProperty('rawResult');
      expect((await stored(intent.id)).payeeAccountId).toBe(account.id);
    });
  });

  describe('receiving accounts', () => {
    it('stores the account the intent was opened with', async () => {
      const user = await createUser();
      const account = await createAccount({ provider: 'manual_cbe', value: '1000123456789', holderName: 'WorkSim CBE' });

      const intent = await openIntent(user);

      expect(await stored(intent.id)).toMatchObject({ payeeAccountId: account.id });
      expect(intent.payee).toEqual({ name: 'WorkSim CBE', account: '1000123456789' });
    });

    it('lets the user pay into the account they picked', async () => {
      const user = await createUser();
      await createAccount({ provider: 'manual_cbe', value: '1000111', holderName: 'First' });
      const second = await createAccount({ provider: 'manual_cbe', value: '1000222', holderName: 'Second' });

      const { status, json } = await api(user, 'POST', '/payments/intents', {
        method: 'cbe',
        payeeAccountId: second.id,
      });

      expect(status).toBe(201);
      expect(json.data.intent!.payee).toEqual({ name: 'Second', account: '1000222' });
      expect(await stored(json.data.intent!.id)).toMatchObject({ payeeAccountId: second.id });
    });

    it('refuses an account of another bank, or one that is switched off', async () => {
      const user = await createUser();
      await createAccount({ provider: 'manual_cbe', value: '1000111', holderName: 'First' });
      const otherBank = await createAccount({ provider: 'manual_boa', value: '2000', holderName: 'BOA' });
      const off = await createAccount({ provider: 'manual_cbe', value: '1000333', holderName: 'Off', enabled: false });

      for (const id of [otherBank.id, off.id, randomUUID()]) {
        const answer = await api(user, 'POST', '/payments/intents', { method: 'cbe', payeeAccountId: id });
        expect([answer.status, answer.json.code]).toEqual([404, 'PROVIDER_DISABLED']);
      }
      expect(await prisma.payment.count({ where: { userId: user.id } })).toBe(0);
    });

    it('checks the payment against the account it was opened with, not the newest one', async () => {
      const user = await createUser();
      const opened = await createAccount({ provider: 'manual_cbe', value: '1000111', holderName: 'Opened With' });
      const intent = await openIntent(user);
      await prisma.payeeAccount.update({ where: { id: opened.id }, data: { enabled: false } });
      await createAccount({ provider: 'manual_cbe', value: '1000999', holderName: 'Newer' });

      await verify(user, intent.id);

      expect(verifier.records[verifier.records.length - 1]?.expected.receiver).toEqual({
        kind: 'account',
        value: '1000111',
        name: 'Opened With',
      });
    });

    it('offers a bank that only exists in the database, with no environment variables for it', async () => {
      const user = await createUser();
      await createAccount({ provider: 'manual_mpesa', kind: 'phone', value: '0922000000', holderName: 'WorkSim M-Pesa' });

      const { status, json } = await api(user, 'POST', '/payments/intents', { method: 'mpesa' });

      expect(status).toBe(201);
      expect(json.data.intent).toMatchObject({
        method: 'mpesa',
        payee: { name: 'WorkSim M-Pesa', account: '0922000000' },
      });
    });

    describe('admin CRUD', () => {
      it('creates, lists, changes and switches off an account', async () => {
        const admin = await createUser('admin');

        const created = await api(admin, 'POST', '/admin/payee-accounts', {
          provider: 'manual_dashen',
          value: '5000123',
          holderName: 'WorkSim Dashen',
          label: 'Main',
        });
        expect(created.status).toBe(201);
        // The bank decides whether the account is a number or a phone, so it cannot be sent wrong.
        expect(created.json.data.account).toMatchObject({
          provider: 'manual_dashen',
          method: 'dashen',
          kind: 'account',
          enabled: true,
        });

        const listed = await api(admin, 'GET', '/admin/payee-accounts?provider=manual_dashen');
        expect(listed.json.data.accounts).toHaveLength(1);

        const id = (created.json.data.account as { id: string }).id;
        const renamed = await api(admin, 'PATCH', `/admin/payee-accounts/${id}`, {
          holderName: 'WorkSim Dashen Bank',
        });
        expect(renamed.json.data.account).toMatchObject({ holderName: 'WorkSim Dashen Bank' });

        const disabled = await api(admin, 'PATCH', `/admin/payee-accounts/${id}`, { enabled: false });
        expect(disabled.json.data.account).toMatchObject({ enabled: false });
        // A disabled account is still listed to an admin, so it can be switched back on.
        expect((await api(admin, 'GET', '/admin/payee-accounts')).json.data.accounts).toHaveLength(1);
      });

      it('refuses a second account with the same number at the same bank', async () => {
        const admin = await createUser('admin');
        const body = { provider: 'manual_awash', value: '7000123', holderName: 'WorkSim Awash' };
        expect((await api(admin, 'POST', '/admin/payee-accounts', body)).status).toBe(201);
        const again = await api(admin, 'POST', '/admin/payee-accounts', body);
        expect([again.status, again.json.code]).toEqual([409, 'ALREADY_EXISTS']);
      });

      it('refuses Chapa and an unknown bank, and an empty change', async () => {
        const admin = await createUser('admin');
        for (const provider of ['chapa', 'manual_nothing']) {
          const answer = await api(admin, 'POST', '/admin/payee-accounts', {
            provider,
            value: '1',
            holderName: 'x',
          });
          expect(answer.status).toBe(400);
        }
        const account = await createAccount();
        expect((await api(admin, 'PATCH', `/admin/payee-accounts/${account.id}`, {})).status).toBe(400);
      });

      it('is closed to a user who is not an admin', async () => {
        const user = await createUser();
        expect((await api(user, 'GET', '/admin/payee-accounts')).status).toBe(403);
        expect(
          (await api(user, 'POST', '/admin/payee-accounts', {
            provider: 'manual_cbe',
            value: '1',
            holderName: 'x',
          })).status,
        ).toBe(403);
      });
    });
  });

  it('TC-60: the history lists manual and Chapa payments with provider and status', async () => {
    const user = await createUser();
    await createManual(user.id, { status: 'under_review', externalRef: 'FT12345678', createdAt: new Date(Date.now() - HOUR) });
    await prisma.payment.create({
      data: { userId: user.id, chapaTxRef: randomUUID(), amount: '450', currency: 'ETB', status: 'succeeded' },
    });
    const { json } = await api(user, 'GET', '/payments');
    expect(json.data.payments.map(({ provider, status, amount }) => [provider, status, amount])).toEqual([
      ['chapa', 'succeeded', '450.00'],
      ['manual_cbe', 'under_review', '450.00'],
    ]);
  });

  it('TC-67: after the pass ends a new ticket needs payment, but the history stays readable', async () => {
    const user = await createUser();
    await createPass(user.id, -1000);
    await prisma.gitHubConnection.create({
      data: { userId: user.id, githubUserId: '1', githubLogin: 'a', accessTokenEncrypted: 'x', scope: 'repo' },
    });
    await prisma.starterRepo.create({
      data: { userId: user.id, starterTemplate: 'react', githubRepoId: randomUUID(), fullName: 'a/b', defaultBranch: 'main' },
    });
    const ticket = await prisma.ticket.create({
      data: { userId: user.id, templateKey: 'react-add-button', status: 'done', content: {
        title: 'Old', scenario: 's', category: 'c', difficulty: 'd', touchedFiles: [], acceptanceCriteria: [], testChecklist: [],
      } },
    });
    await prisma.ticket.createMany({
      data: [1, 2].map(() => ({ userId: user.id, templateKey: 'react-add-button', status: 'done' as const, content: {} })),
    });

    expect((await api(user, 'POST', '/tickets', {})).status).toBe(402);
    expect((await api(user, 'GET', `/tickets/${ticket.id}`)).status).toBe(200);
  });
});
