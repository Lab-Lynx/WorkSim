import { describe, expect, it } from 'vitest';
import {
  approvePaymentSchema,
  createIntentSchema,
  listAdminPaymentsSchema,
  rejectPaymentSchema,
  verifyIntentSchema,
} from '../../src/validators/payment.validators.js';

const id = '3f0f6c1e-5b0a-4c52-9a53-0b8f7a4f2d11';

describe('payment validators', () => {
  it('drops fields the client must not set (TC-165)', () => {
    const extra = { status: 'succeeded', provider: 'chapa', userId: 'x', role: 'admin', amount: '1' };
    expect(createIntentSchema.parse({ body: { method: 'cbe', ...extra } }).body).toEqual({ method: 'cbe' });
    expect(
      verifyIntentSchema.parse({ params: { intentId: id }, body: { reference: 'R', ...extra } }).body,
    ).toEqual({ reference: 'R' });
    expect(
      approvePaymentSchema.parse({ params: { paymentId: id }, body: { note: ' ok ', ...extra } }).body,
    ).toEqual({ note: 'ok' });
  });

  it.each([{ method: 'chapa' }, { method: ['cbe'] }, {}, undefined])('refuses intent body %j', (body) => {
    expect(createIntentSchema.safeParse({ body }).success).toBe(false);
  });

  it('refuses a missing, wrong type or huge reference, and a bad ID', () => {
    for (const reference of [undefined, 123456, { gt: '' }, 'A'.repeat(201)]) {
      expect(verifyIntentSchema.safeParse({ params: { intentId: id }, body: { reference } }).success).toBe(false);
    }
    expect(verifyIntentSchema.safeParse({ params: { intentId: '1' }, body: { reference: 'R' } }).success).toBe(false);
  });

  it('approve works without a body', () => {
    expect(approvePaymentSchema.parse({ params: { paymentId: id }, body: undefined }).body).toEqual({});
  });

  it.each([
    ['a', false],
    ['     ', false],
    ['12345', true],
    ['x'.repeat(500), true],
    ['x'.repeat(501), false],
  ])('reject reason %#: %s', (reason, ok) => {
    expect(rejectPaymentSchema.safeParse({ params: { paymentId: id }, body: { reason } }).success).toBe(ok);
  });

  it('removes a null character from the reason and the note, because Postgres cannot store it', () => {
    const params = { paymentId: id };
    expect(rejectPaymentSchema.parse({ params, body: { reason: 'Wrong\u0000 amount' } }).body.reason).toBe('Wrong amount');
    expect(approvePaymentSchema.parse({ params, body: { note: 'ok\u0000' } }).body.note).toBe('ok');
  });

  it('list filters have defaults and limits', () => {
    expect(listAdminPaymentsSchema.parse({ query: {} }).query).toEqual({ status: 'under_review', limit: 20 });
    expect(listAdminPaymentsSchema.parse({ query: { limit: '50', status: 'rejected' } }).query).toEqual({
      status: 'rejected',
      limit: 50,
    });
    for (const query of [{ limit: '51' }, { limit: 'x' }, { status: 'nope' }, { cursor: 'x' }]) {
      expect(listAdminPaymentsSchema.safeParse({ query }).success).toBe(false);
    }
  });
});
