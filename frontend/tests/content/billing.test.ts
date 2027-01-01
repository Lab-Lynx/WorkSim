import { describe, expect, it } from 'vitest';
import * as billing from '@/content/billing';
import type { PaymentMethod } from '@/types';

/** `PAYMENT_METHOD_NAMES` is typed `Record<PaymentMethod, string>`, so these are all of them. */
const PAYMENT_METHODS = Object.keys(billing.PAYMENT_METHOD_NAMES) as PaymentMethod[];

describe('billing content', () => {
  it('has no price, because only the server knows it', () => {
    expect(JSON.stringify(billing)).not.toMatch(/\d+\s*ETB/);
  });

  it('names all nine banks, so none of them shows as blank', () => {
    expect(PAYMENT_METHODS).toHaveLength(9);
    for (const method of PAYMENT_METHODS) {
      expect(billing.PAYMENT_METHOD_NAMES[method]).toBeTruthy();
    }
  });

  it('warns about same-bank transfers for every method, not only the two oldest', () => {
    for (const method of PAYMENT_METHODS) {
      const note = billing.paymentMethodNote(method);
      expect(note).toContain(billing.PAYMENT_METHOD_NAMES[method]);
      expect(note).toMatch(/cannot be checked automatically/);
    }
  });

  it('has the four steps in order', () => {
    expect(billing.BILLING_STEPS.map((step) => step.id)).toEqual([
      'method',
      'send',
      'reference',
      'check',
    ]);
  });
});
