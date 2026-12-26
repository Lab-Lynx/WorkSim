import { describe, expect, it } from 'vitest';
import {
  claimCertificateSchema,
  publicCertificateSchema,
  revokeCertificateSchema,
} from '../../src/validators/certificate.validators.js';

const certificateId = '7f1c1a52-6d3f-4c55-9d3e-3f7b2f6d2c11';

describe('claimCertificateSchema (EP-52, TC-135)', () => {
  const claim = (displayName: unknown) =>
    claimCertificateSchema.safeParse({ body: { displayName } });

  it.each([
    ['  Abebe Bikila  ', 'Abebe Bikila'],
    ['Al', 'Al'],
    ['A'.repeat(80), 'A'.repeat(80)],
    [` ${'A'.repeat(80)}\n`, 'A'.repeat(80)],
    ['አበበ ቢቂላ', 'አበበ ቢቂላ'],
    ["<b>O'Neil</b>", "<b>O'Neil</b>"],
  ])('accepts %j as %j', (raw, name) => {
    expect(claim(raw).data?.body).toEqual({ displayName: name });
  });

  it.each([
    [''],
    [' A '],
    ['A'.repeat(81)],
    ['Abebe\nBikila'],
    ['Abebe\r\nBikila'],
    ['Abebe\u2028Bikila'],
    ['Abebe\u2029Bikila'],
    ['Abebe\tBikila'],
    ['Abebe\u0000Bikila'],
    ['Abebe\u0085Bikila'],
    ['Abebe\u007fBikila'],
    [42],
    [null],
    [undefined],
  ])('refuses %j', (raw) => {
    expect(claim(raw).success).toBe(false);
  });

  it('refuses a request without a body, and drops other fields', () => {
    expect(claimCertificateSchema.safeParse({}).success).toBe(false);
    const parsed = claimCertificateSchema.parse({
      body: { displayName: 'Abebe', userId: 'x', status: 'valid' },
    });
    expect(parsed.body).toEqual({ displayName: 'Abebe' });
  });
});

describe('publicCertificateSchema (EP-54)', () => {
  it.each([
    ['q83vEjRWeJCrze8SNFZ4kA', true],
    ['abc_-9', true],
    ['', false],
    ['a b', false],
    ['abc\u0000', false],
    ["' OR 1=1", false],
    ['abc\n', false],
  ])('%j: %s', (publicId, valid) => {
    expect(publicCertificateSchema.safeParse({ params: { publicId } }).success).toBe(valid);
  });
});

describe('revokeCertificateSchema (EP-49)', () => {
  const revoke = (reason: unknown, id = certificateId) =>
    revokeCertificateSchema.safeParse({ params: { certificateId: id }, body: { reason } });

  it('trims the reason and accepts 5 to 500 characters', () => {
    expect(revoke('  cheat  ').data?.body).toEqual({ reason: 'cheat' });
    expect(revoke('x'.repeat(500)).success).toBe(true);
  });

  it.each([['  abcd  '], ['x'.repeat(501)], [undefined]])('refuses the reason %j', (reason) => {
    expect(revoke(reason).success).toBe(false);
  });

  it('refuses an ID that is not a UUID, and a request without a body', () => {
    expect(revoke('Cheating', '1').success).toBe(false);
    expect(revokeCertificateSchema.safeParse({ params: { certificateId } }).success).toBe(false);
  });
});
