import { describe, expect, it } from 'vitest';
import * as billing from '@/content/billing';

describe('billing content', () => {
  it('has no price, because only the server knows it', () => {
    expect(JSON.stringify(billing)).not.toMatch(/\d+\s*ETB/);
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
