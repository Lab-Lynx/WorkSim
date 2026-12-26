import { describe, expect, it } from 'vitest';
import { generateIntentCode } from '../../src/services/payment-intent.service.js';

describe('generateIntentCode (TC-28, TC-32)', () => {
  const codes = Array.from({ length: 2000 }, generateIntentCode);

  it('uses the format WS- plus 6 easy to read characters', () => {
    for (const code of codes) expect(code).toMatch(/^WS-[2-9A-HJKMNP-Z]{6}$/);
  });

  it('does not repeat in many tries', () => {
    // About 890 million codes exist. One collision in 2000 is possible but very rare.
    expect(new Set(codes).size).toBeGreaterThanOrEqual(1999);
  });
});
