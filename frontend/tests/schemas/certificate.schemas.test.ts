import { describe, expect, it } from 'vitest';
import { claimCertificateSchema } from '@/schemas/certificate.schemas';

describe('claimCertificateSchema', () => {
  it('trims the name', () => {
    expect(claimCertificateSchema.parse({ displayName: '  Abeba Kebede ' })).toEqual({
      displayName: 'Abeba Kebede',
    });
  });

  it.each(['', ' A ', 'a'.repeat(81), 'Abeba\nKebede', 'Abeba\u2028Kebede'])(
    'refuses %j',
    (displayName) => {
      expect(claimCertificateSchema.safeParse({ displayName }).success).toBe(false);
    }
  );

  it('accepts names in Amharic', () => {
    expect(claimCertificateSchema.safeParse({ displayName: 'አበበ ከበደ' }).success).toBe(true);
  });
});
