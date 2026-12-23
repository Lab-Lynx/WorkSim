import { afterEach, describe, expect, it } from 'vitest';
import { env } from '../../../src/config/env.js';
import {
  getCheckoutProvider,
  isCheckoutEnabled,
} from '../../../src/integrations/payments/checkout-provider.js';

describe('checkout provider switch (FR-73)', () => {
  const initial = env.PAYMENT_CHAPA_ENABLED;
  afterEach(() => {
    env.PAYMENT_CHAPA_ENABLED = initial;
  });

  it('gives access to Chapa when it is on', () => {
    env.PAYMENT_CHAPA_ENABLED = true;
    expect(isCheckoutEnabled()).toBe(true);
    expect(getCheckoutProvider().initializePayment).toBeTypeOf('function');
  });

  it('refuses with 404 PROVIDER_DISABLED when it is off', () => {
    env.PAYMENT_CHAPA_ENABLED = false;
    expect(isCheckoutEnabled()).toBe(false);
    expect(() => getCheckoutProvider()).toThrow(
      expect.objectContaining({ statusCode: 404, code: 'PROVIDER_DISABLED' }),
    );
  });
});
