import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  makeUser,
  makeVerifiedUser,
  makeUnverifiedUser,
  makeAdminUser,
  makeDisabledUser,
  makePayment,
  makeTicket,
  makeSubmission,
  makeEvaluation,
  makeTicketWithEvaluation,
  makeCertificate,
  FakeEmailProvider,
  FakeManualPaymentVerifier,
  freezeTime,
  advanceTime,
  advanceHours,
  advanceMinutes,
  advanceDays,
  restoreTime,
  EXPIRY_WINDOW_MS,
  RESEND_COOLDOWN_MS,
  REMINDER_DAYS_MS,
  assertSafeTestDatabaseUrl,
  UnsafeTestDatabaseError,
} from './index.js';

describe('tests/helpers — factories and fakes (Doc 17 §17.1, PB-073, #393)', () => {
  describe('User factories', () => {
    it('creates a default valid user fixture', () => {
      const user = makeUser();
      expect(user.id).toBeDefined();
      expect(user.email).toContain('@');
      expect(user.role).toBe('user');
      expect(user.disabled).toBe(false);
      expect(user.emailVerifiedAt).toBeInstanceOf(Date);
    });

    it('creates an unverified user fixture with emailVerifiedAt = null', () => {
      const user = makeUnverifiedUser();
      expect(user.emailVerifiedAt).toBeNull();
      expect(user.role).toBe('user');
    });

    it('creates a verified user fixture with emailVerifiedAt as a valid Date', () => {
      const user = makeVerifiedUser();
      expect(user.emailVerifiedAt).toBeInstanceOf(Date);
    });

    it('creates an admin user fixture with role = "admin"', () => {
      const admin = makeAdminUser();
      expect(admin.role).toBe('admin');
      expect(admin.emailVerifiedAt).toBeInstanceOf(Date);
    });

    it('creates a disabled user fixture with disabled = true', () => {
      const disabled = makeDisabledUser();
      expect(disabled.disabled).toBe(true);
    });

    it('allows custom field overrides in user factories', () => {
      const custom = makeUser({ email: 'custom@example.com', name: 'Custom Name' });
      expect(custom.email).toBe('custom@example.com');
      expect(custom.name).toBe('Custom Name');
    });
  });

  describe('Payment factories (Migration B with optional chapaTxRef)', () => {
    it('creates a default payment fixture with optional chapaTxRef', () => {
      const payment = makePayment();
      expect(payment.id).toBeDefined();
      expect(payment.status).toBe('pending');
      expect(payment.provider).toBe('manual_cbe');
      expect(payment.amount).toBe('450.00');
      expect(payment.currency).toBe('ETB');
      expect(payment.chapaTxRef).toBeNull();
    });

    it('supports all valid Payment statuses including product phase', () => {
      const statuses = ['pending', 'succeeded', 'failed', 'under_review', 'expired', 'rejected'] as const;
      for (const status of statuses) {
        const payment = makePayment({ status });
        expect(payment.status).toBe(status);
      }
    });

    it('supports Chapa and manual providers', () => {
      const chapa = makePayment({ provider: 'chapa', chapaTxRef: 'chapa-tx-123' });
      expect(chapa.provider).toBe('chapa');
      expect(chapa.chapaTxRef).toBe('chapa-tx-123');

      const telebirr = makePayment({ provider: 'manual_telebirr', intentCode: 'INT-9988' });
      expect(telebirr.provider).toBe('manual_telebirr');
      expect(telebirr.intentCode).toBe('INT-9988');
    });
  });

  describe('Ticket and Evaluation factories', () => {
    it('creates a ticket with valid structure', () => {
      const ticket = makeTicket();
      expect(ticket.id).toBeDefined();
      expect(ticket.templateKey).toBe('ticket-01');
      expect(ticket.status).toBe('assigned');
      expect(ticket.content).toBeDefined();
    });

    it('creates a submission with evaluation attached', () => {
      const sub = makeSubmission({ attempt: 1, ciPassed: true });
      expect(sub.attempt).toBe(1);
      expect(sub.ciPassed).toBe(true);

      const evaluation = makeEvaluation({ submissionId: sub.id, totalScore: 85 });
      expect(evaluation.submissionId).toBe(sub.id);
      expect(evaluation.totalScore).toBe(85);
      expect(evaluation.feedback).toBeDefined();
    });

    it('creates a completed ticket with final evaluation using makeTicketWithEvaluation', () => {
      const composite = makeTicketWithEvaluation({
        totalScore: 92,
        ticketStatus: 'done',
      });
      expect(composite.ticket.status).toBe('done');
      expect(composite.submission.ciPassed).toBe(true);
      expect(composite.evaluation.totalScore).toBe(92);
      expect(composite.evaluation.submissionId).toBe(composite.submission.id);
    });
  });

  describe('Certificate factory', () => {
    it('creates a certificate fixture matching doc 14 §14.8', () => {
      const cert = makeCertificate();
      expect(cert.id).toBeDefined();
      expect(cert.publicId).toHaveLength(32);
      expect(cert.displayName).toBe('Test Student');
      expect(cert.taskCount).toBe(5);
      expect(Number(cert.averageScore)).toBeGreaterThanOrEqual(60);
      expect(cert.policyVersion).toBe(1);
      expect(cert.revokedAt).toBeNull();
      expect(cert.rubricAverages).toBeDefined();
    });

    it('supports revoked certificates with revokedReason', () => {
      const revokedAt = new Date();
      const cert = makeCertificate({
        revokedAt,
        revokedReason: 'Plagiarism in final task submission',
      });
      expect(cert.revokedAt).toEqual(revokedAt);
      expect(cert.revokedReason).toBe('Plagiarism in final task submission');
    });
  });

  describe('FakeEmailProvider', () => {
    let fakeMailer: FakeEmailProvider;

    beforeEach(() => {
      fakeMailer = new FakeEmailProvider();
    });

    it('records sent emails and reports lastSent', async () => {
      expect(fakeMailer.sentEmails).toHaveLength(0);
      expect(fakeMailer.lastSent).toBeUndefined();

      await fakeMailer.send({
        to: 'user@example.com',
        subject: 'Verify your email',
        html: '<p>Link</p>',
        text: 'Link',
      });

      expect(fakeMailer.sentEmails).toHaveLength(1);
      expect(fakeMailer.lastSent?.to).toBe('user@example.com');
      expect(fakeMailer.lastSent?.subject).toBe('Verify your email');
    });

    it('fails on demand when shouldFail is set or nextError is provided', async () => {
      fakeMailer.setFail(true);
      await expect(
        fakeMailer.send({
          to: 'user@example.com',
          subject: 'Test',
          html: '',
          text: '',
        }),
      ).rejects.toThrow('FakeEmailProvider simulated failure');

      fakeMailer.setFail(false);
      fakeMailer.failNext(new Error('Custom mail delivery error'));
      await expect(
        fakeMailer.send({
          to: 'user@example.com',
          subject: 'Test 2',
          html: '',
          text: '',
        }),
      ).rejects.toThrow('Custom mail delivery error');

      // Next call succeeds because failNext is single-shot
      await expect(
        fakeMailer.send({
          to: 'user@example.com',
          subject: 'Test 3',
          html: '',
          text: '',
        }),
      ).resolves.toBeUndefined();
    });

    it('clears recorded emails', async () => {
      await fakeMailer.send({
        to: 'user@example.com',
        subject: 'Test',
        html: '',
        text: '',
      });
      expect(fakeMailer.sentEmails).toHaveLength(1);
      fakeMailer.clear();
      expect(fakeMailer.sentEmails).toHaveLength(0);
    });
  });

  describe('FakeManualPaymentVerifier', () => {
    let verifier: FakeManualPaymentVerifier;

    beforeEach(() => {
      verifier = new FakeManualPaymentVerifier();
    });

    it('records verify calls and defaults to verified outcome', async () => {
      const res = await verifier.verify({
        method: 'cbe',
        reference: 'TX12345678',
        expected: {
          minAmount: '450.00',
          receiver: { kind: 'account', value: '1000123456' },
          notBefore: new Date(),
        },
      });

      expect(res.outcome).toBe('verified');
      expect(verifier.records).toHaveLength(1);
      expect(verifier.records[0]?.reference).toBe('TX12345678');
    });

    it('returns scripted outcomes', async () => {
      verifier.scriptNotFound();
      let res = await verifier.verify({
        method: 'cbe',
        reference: 'REF1',
        expected: { minAmount: '450.00', receiver: null, notBefore: new Date() },
      });
      expect(res.outcome).toBe('not_found');

      verifier.scriptAmountTooLow('300.00');
      res = await verifier.verify({
        method: 'cbe',
        reference: 'REF2',
        expected: { minAmount: '450.00', receiver: null, notBefore: new Date() },
      });
      expect(res.outcome).toBe('amount_too_low');
      if (res.outcome === 'amount_too_low') {
        expect(res.foundAmount).toBe('300.00');
      }

      verifier.scriptWrongReceiver();
      res = await verifier.verify({
        method: 'cbe',
        reference: 'REF3',
        expected: { minAmount: '450.00', receiver: null, notBefore: new Date() },
      });
      expect(res.outcome).toBe('wrong_receiver');

      const pastDate = new Date(Date.now() - 3600000);
      verifier.scriptTooEarly(pastDate);
      res = await verifier.verify({
        method: 'cbe',
        reference: 'REF4',
        expected: { minAmount: '450.00', receiver: null, notBefore: new Date() },
      });
      expect(res.outcome).toBe('too_early');
      if (res.outcome === 'too_early') {
        expect(res.paidAt).toEqual(pastDate);
      }

      verifier.scriptUnavailable();
      res = await verifier.verify({
        method: 'cbe',
        reference: 'REF5',
        expected: { minAmount: '450.00', receiver: null, notBefore: new Date() },
      });
      expect(res.outcome).toBe('provider_unavailable');
    });

    it('supports scripted queue of sequential results', async () => {
      verifier.setResultsQueue([
        { outcome: 'not_found' },
        { outcome: 'provider_unavailable' },
        { outcome: 'verified', amount: '450.00', paidAt: new Date() },
      ]);

      const call = () =>
        verifier.verify({
          method: 'cbe',
          reference: 'REF',
          expected: { minAmount: '450.00', receiver: null, notBefore: new Date() },
        });

      expect((await call()).outcome).toBe('not_found');
      expect((await call()).outcome).toBe('provider_unavailable');
      expect((await call()).outcome).toBe('verified');
    });

    it('supports simulated slow delays', async () => {
      verifier.scriptSlow(50, { outcome: 'verified', amount: '450.00', paidAt: new Date() });
      const start = Date.now();
      const res = await verifier.verify({
        method: 'telebirr',
        reference: 'TEL123',
        expected: { minAmount: '450.00', receiver: null, notBefore: new Date() },
      });
      const elapsed = Date.now() - start;
      expect(res.outcome).toBe('verified');
      expect(elapsed).toBeGreaterThanOrEqual(40);
    });
  });

  describe('Clock helpers and time constants', () => {
    afterEach(() => {
      restoreTime();
    });

    it('exports expected standard time windows', () => {
      expect(EXPIRY_WINDOW_MS).toBe(48 * 60 * 60 * 1000); // 48h
      expect(RESEND_COOLDOWN_MS).toBe(60 * 1000); // 60s
      expect(REMINDER_DAYS_MS).toBe(7 * 24 * 60 * 60 * 1000); // 7d
    });

    it('freezes and advances fake time accurately', () => {
      const fixed = new Date('2026-11-01T12:00:00.000Z');
      freezeTime(fixed);
      expect(new Date().toISOString()).toBe('2026-11-01T12:00:00.000Z');

      advanceMinutes(30);
      expect(new Date().toISOString()).toBe('2026-11-01T12:30:00.000Z');

      advanceHours(2);
      expect(new Date().toISOString()).toBe('2026-11-01T14:30:00.000Z');

      advanceDays(1);
      expect(new Date().toISOString()).toBe('2026-11-02T14:30:00.000Z');

      advanceTime(1000);
      expect(new Date().toISOString()).toBe('2026-11-02T14:30:01.000Z');

      restoreTime();
    });
  });

  describe('Test DB guards integration', () => {
    it('assertSafeTestDatabaseUrl allows safe local test database URLs', () => {
      expect(() =>
        assertSafeTestDatabaseUrl('postgresql://postgres:secret@localhost:5432/worksim_test'),
      ).not.toThrow();
      expect(() =>
        assertSafeTestDatabaseUrl('postgres://user:pass@127.0.0.1:5432/app_test_db'),
      ).not.toThrow();
    });

    it('assertSafeTestDatabaseUrl rejects production or non-test URLs', () => {
      expect(() =>
        assertSafeTestDatabaseUrl('postgresql://produser:secret@db.production.internal:5432/worksim_prod'),
      ).toThrow(UnsafeTestDatabaseError);

      expect(() =>
        assertSafeTestDatabaseUrl('postgresql://postgres:secret@localhost:5432/worksim_prod'),
      ).toThrow(UnsafeTestDatabaseError);
    });
  });
});

