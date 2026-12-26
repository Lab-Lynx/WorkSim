import { describe, expect, it } from 'vitest';
import { ERROR_CODES, getErrorCodeInfo } from '@/lib/api/error-codes';
import { SUPPORT_EMAIL } from '@/config/app.config';

describe('getErrorCodeInfo', () => {
  it('knows every backend code', () => {
    for (const code of Object.values(ERROR_CODES)) expect(getErrorCodeInfo(code)).toBeDefined();
  });

  it('returns nothing for an unknown code, no code, or a name from Object.prototype', () => {
    expect(getErrorCodeInfo('SOMETHING_NEW')).toBeUndefined();
    expect(getErrorCodeInfo(undefined)).toBeUndefined();
    expect(getErrorCodeInfo('toString')).toBeUndefined();
  });

  it('uses the texts from doc 16', () => {
    expect(getErrorCodeInfo('INVALID_REFERENCE_FORMAT')).toMatchObject({
      message: 'Check the reference. It should be 6 to 40 letters and numbers.',
      target: 'field',
    });
    expect(getErrorCodeInfo('REFERENCE_ALREADY_USED')?.message).toBe(
      `This reference was already used. If this is a mistake, email ${SUPPORT_EMAIL}.`
    );
    expect(getErrorCodeInfo('TOO_MANY_ATTEMPTS')?.message).toBe(
      'Too many tries. Please wait and try again.'
    );
  });
});
