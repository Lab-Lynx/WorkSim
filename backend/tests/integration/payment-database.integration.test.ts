import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { PaymentProvider, PaymentStatus, Prisma } from '@prisma/client';
import { prisma } from '../../src/config/db.js';
import {
  findPaymentHoldingReference,
  findPendingIntent,
  isUniqueViolation,
  PAYMENT_INDEX,
} from '../../src/services/payment-lookup.service.js';
import { settleChapaPayment } from '../../src/services/payment-settlement.service.js';
import { serializePayment } from '../../src/serializers/payment.serializer.js';

/** Payment tables against a real PostgreSQL (Doc 14 §14.2–14.4, DR-12 to DR-15). */
describe('payment database', () => {
  let userId: string;

  const createUser = async () =>
    (await prisma.user.create({ data: { email: `${randomUUID()}@example.com`, passwordHash: 'x' } })).id;

  const createManual = (data: Partial<Prisma.PaymentUncheckedCreateInput> = {}) =>
    prisma.payment.create({
      data: {
        userId,
        provider: 'manual_cbe',
        intentCode: `T-${randomUUID().slice(0, 8)}`,
        expiresAt: new Date(Date.now() + 3_600_000),
        amount: '450.00',
        currency: 'ETB',
        ...data,
      },
    });

  const rejection = (promise: Promise<unknown>): Promise<unknown> =>
    promise.then(
      () => {
        throw new Error('expected the database to reject this');
      },
      (error: unknown) => error,
    );

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "Payment", "PayeeAccount", "Subscription", "User" CASCADE',
    );
    userId = await createUser();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('existing Chapa rows', () => {
    it('a payment written the old way, without the new columns, is a Chapa payment', async () => {
      await prisma.$executeRaw`
        INSERT INTO "Payment" ("id", "userId", "chapaTxRef", "amount", "currency")
        VALUES ('legacy-1', ${userId}, 'chapa-legacy-1', 450.00, 'ETB')`;

      const row = await prisma.payment.findUniqueOrThrow({ where: { id: 'legacy-1' } });

      expect(row).toMatchObject({
        provider: 'chapa',
        status: 'pending',
        chapaTxRef: 'chapa-legacy-1',
        intentCode: null,
        externalRef: null,
      });
    });
  });

  describe('manual intents', () => {
    it.each([{ intentCode: null }, { expiresAt: null }])('DR-12: rejects a manual payment with %j', async (missing) => {
      const error = await rejection(createManual(missing));
      expect(String(error)).toContain('payment_manual_needs_intent');
    });

    it.each(['manual_telebirr', 'manual_boa', 'manual_kaafiebirr'] as const)(
      'DR-13: allows one pending manual intent per user, %s included',
      async (provider) => {
        const open = await createManual();

        const error = await rejection(createManual({ provider }));

        expect(isUniqueViolation(error, PAYMENT_INDEX.oneOpenIntent)).toBe(true);
        expect((await findPendingIntent(userId))?.id).toBe(open.id);
      },
    );

    it('DR-13: holds for a bank added after CBE and Telebirr, on both sides', async () => {
      const open = await createManual({ provider: 'manual_mpesa' });

      const error = await rejection(createManual({ provider: 'manual_dashen' }));

      expect(isUniqueViolation(error, PAYMENT_INDEX.oneOpenIntent)).toBe(true);
      expect((await findPendingIntent(userId))?.id).toBe(open.id);
    });

    it('DR-13: ignores closed intents, Chapa checkouts and other users', async () => {
      await createManual({ status: 'expired' });
      await prisma.payment.create({
        data: { userId, chapaTxRef: `chapa-${randomUUID()}`, amount: '450.00', currency: 'ETB' },
      });
      expect(await findPendingIntent(userId)).toBeNull();

      await expect(createManual()).resolves.toBeTruthy();
      await expect(createManual({ userId: await createUser() })).resolves.toBeTruthy();
    });

    it('rejects a duplicate intent code', async () => {
      await createManual({ intentCode: 'WS-SAME01', status: 'expired' });
      const error = await rejection(createManual({ intentCode: 'WS-SAME01' }));
      expect(isUniqueViolation(error, PAYMENT_INDEX.intentCode)).toBe(true);
    });
  });

  describe('references', () => {
    const claim = async (status: PaymentStatus, provider: PaymentProvider = 'manual_cbe') =>
      createManual({ userId: await createUser(), provider, status, externalRef: 'FT12345678' });

    it.each(['succeeded', 'under_review'] as const)('DR-14: a %s payment holds its reference', async (status) => {
      const holder = await claim(status);

      const error = await rejection(claim('succeeded'));

      expect(isUniqueViolation(error, PAYMENT_INDEX.referenceClaimedOnce)).toBe(true);
      expect((await findPaymentHoldingReference('manual_cbe', ' ft1234 5678 '))?.id).toBe(holder.id);
    });

    it.each(['rejected', 'expired'] as const)('DR-14: a %s payment releases its reference', async (status) => {
      await claim(status);
      expect(await findPaymentHoldingReference('manual_cbe', 'FT12345678')).toBeNull();
      await expect(claim('succeeded')).resolves.toBeTruthy();
    });

    it('the same text can be used once for each method', async () => {
      await claim('succeeded', 'manual_cbe');
      expect(await findPaymentHoldingReference('manual_telebirr', 'FT12345678')).toBeNull();
      await expect(claim('succeeded', 'manual_telebirr')).resolves.toBeTruthy();
    });

    it('two claims at the same moment leave exactly one winner', async () => {
      const results = await Promise.allSettled([claim('succeeded'), claim('succeeded')]);
      expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    });
  });

  it('DR-15: stores attempts and deletes them with their payment', async () => {
    const payment = await createManual();
    await prisma.paymentAttempt.create({
      data: { paymentId: payment.id, userId, reference: 'FT12345678', outcome: 'not_found' },
    });
    expect(await prisma.paymentAttempt.count({ where: { userId } })).toBe(1);

    await prisma.payment.delete({ where: { id: payment.id } });

    expect(await prisma.paymentAttempt.count({ where: { userId } })).toBe(0);
  });

  it('DR-15: keeps what the verifier reported on an attempt', async () => {
    const payment = await createManual();
    const paidAt = new Date('2026-02-20T12:00:00.000Z');

    const attempt = await prisma.paymentAttempt.create({
      data: {
        paymentId: payment.id,
        userId,
        reference: 'FT12345678',
        outcome: 'amount_too_low',
        amountFound: '100.00',
        receiverMatch: 'matched',
        paidAt,
        providerRef: 'FT26EXAMPLE1',
        confirmedBefore: false,
        rawResult: { outcome: 'amount_too_low', foundAmount: '100.00' },
      },
    });

    const stored = await prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    expect(stored.amountFound?.toFixed(2)).toBe('100.00');
    expect(stored).toMatchObject({
      receiverMatch: 'matched',
      paidAt,
      providerRef: 'FT26EXAMPLE1',
      confirmedBefore: false,
      rawResult: { outcome: 'amount_too_low', foundAmount: '100.00' },
    });
  });

  it('an attempt that asked nobody keeps every reported field empty', async () => {
    const payment = await createManual();
    const attempt = await prisma.paymentAttempt.create({
      data: { paymentId: payment.id, userId, reference: 'FT12345678', outcome: 'provider_unavailable' },
    });

    expect(await prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).toMatchObject({
      amountFound: null,
      receiverMatch: null,
      paidAt: null,
      providerRef: null,
      confirmedBefore: null,
      rawResult: null,
    });
  });

  describe('receiving accounts', () => {
    const createAccount = (data: Partial<Prisma.PayeeAccountUncheckedCreateInput> = {}) =>
      prisma.payeeAccount.create({
        data: {
          provider: 'manual_cbe',
          kind: 'account',
          value: '1000123456789',
          holderName: 'WorkSim CBE',
          ...data,
        },
      });

    it('allows the same number at two banks, but not twice at one', async () => {
      await createAccount();
      await expect(createAccount({ provider: 'manual_dashen' })).resolves.toBeTruthy();

      const error = await rejection(createAccount({ holderName: 'Someone else' }));

      // P2002 with the (provider, value) key named in `meta` is the shape
      // `isUniqueViolation` reads in production. The rendered message is not.
      expect((error as Prisma.PrismaClientKnownRequestError).code).toBe('P2002');
      expect(JSON.stringify((error as Prisma.PrismaClientKnownRequestError).meta)).toContain(
        'PayeeAccount_provider_value_key',
      );
      expect(await prisma.payeeAccount.count()).toBe(2);
    });

    it('refuses to delete an account a payment was sent to', async () => {
      const account = await createAccount();
      await createManual({ payeeAccountId: account.id });

      const error = await rejection(prisma.payeeAccount.delete({ where: { id: account.id } }));

      // P2003 is Prisma's foreign-key code. The rendered message is not a contract.
      expect((error as Prisma.PrismaClientKnownRequestError).code).toBe('P2003');
      expect(await prisma.payeeAccount.count()).toBe(1);
    });

    it('keeps a payment readable when its account is switched off', async () => {
      const account = await createAccount();
      const payment = await createManual({ payeeAccountId: account.id });

      await prisma.payeeAccount.update({ where: { id: account.id }, data: { enabled: false } });

      const stored = await prisma.payment.findUniqueOrThrow({
        where: { id: payment.id },
        include: { payeeAccount: true },
      });
      expect(stored.payeeAccount).toMatchObject({ value: '1000123456789', enabled: false });
    });
  });

  it('keeps review data out of the public shape, except a rejection reason', async () => {
    const row = await createManual({
      status: 'rejected',
      externalRef: 'FT12345678',
      payerName: 'Payer Name',
      reviewedById: 'admin-1',
      reviewedAt: new Date(),
      reviewNote: 'wrong receiver',
      overpaidBy: '10.50',
    });

    const stored = await prisma.payment.findUniqueOrThrow({ where: { id: row.id } });
    expect(stored).toMatchObject({ reviewedById: 'admin-1', reviewNote: 'wrong receiver' });
    expect(stored.overpaidBy?.toFixed(2)).toBe('10.50');

    // A rejected payer is told why, so `reviewNote` rides along. Nothing else from the
    // review does: reviewedById, reviewedAt, externalRef, payerName and overpaidBy stay in.
    expect(Object.keys(serializePayment(stored)).sort()).toEqual(
      ['amount', 'createdAt', 'currency', 'id', 'paidAt', 'provider', 'reviewNote', 'status'].sort(),
    );
    expect(serializePayment(stored).reviewNote).toBe('wrong receiver');
    expect(serializePayment(stored).amount).toBe('450.00');

    // An internal note on any other status is not the payer's business.
    const approved = await prisma.payment.findUniqueOrThrow({
      where: { id: (await createManual({ status: 'succeeded', reviewNote: 'looks fine' })).id },
    });
    expect(Object.keys(serializePayment(approved))).not.toContain('reviewNote');
  });

  it.each(['active', 'past_due'] as const)(
    'a Chapa payment uses an ended %s pass again instead of adding a second row',
    async (status) => {
      const ended = await prisma.subscription.create({
        data: { userId, status, currentPeriodEnd: new Date(Date.now() - 86_400_000) },
      });
      await prisma.payment.create({
        data: { userId, chapaTxRef: `chapa-${randomUUID()}`, amount: '450.00', currency: 'ETB' },
      });
      const { chapaTxRef } = await prisma.payment.findFirstOrThrow({ where: { userId } });

      await settleChapaPayment(chapaTxRef!, 'succeeded');

      const rows = await prisma.subscription.findMany({ where: { userId } });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ id: ended.id, status: 'active' });
      expect(rows[0]!.currentPeriodEnd.getTime()).toBeGreaterThan(Date.now());
    },
  );
});
