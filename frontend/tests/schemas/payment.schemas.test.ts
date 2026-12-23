import { describe, expect, it } from 'vitest';
import { referenceSchema } from '@/schemas/payment.schemas';

describe('referenceSchema', () => {
  it('removes spaces and keeps the case, which matters for CBE receipt IDs', () => {
    expect(referenceSchema.parse({ reference: ' aB1 2433 5xYz ' })).toEqual({
      reference: 'aB124335xYz',
    });
  });

  it.each(['', 'AB123', 'A'.repeat(41), 'FT-2433-5ABC', '<script>'])('refuses %j', (reference) => {
    expect(referenceSchema.safeParse({ reference }).error?.issues[0]?.message).toBe(
      'Check the reference. It should be 6 to 40 letters and numbers.'
    );
  });

  it.each(['A'.repeat(6), '9'.repeat(40)])('accepts the limits: %s', (reference) => {
    expect(referenceSchema.safeParse({ reference }).success).toBe(true);
  });
});
