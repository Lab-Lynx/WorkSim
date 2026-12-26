import { describe, expect, it } from 'vitest';
import { acceptTermsSchema, updateDisplayNameSchema } from '../../src/validators/user.validators.js';

describe('user.validators', () => {
  it('accepts a trimmed name of at least 2 characters', async () => {
    const parsed = await updateDisplayNameSchema.parseAsync({
      body: { name: '  Ada  ' },
    });
    expect(parsed.body.name).toBe('Ada');
  });

  it('rejects whitespace-only and too-short names', async () => {
    await expect(
      updateDisplayNameSchema.parseAsync({ body: { name: '   ' } }),
    ).rejects.toBeTruthy();
    await expect(
      updateDisplayNameSchema.parseAsync({ body: { name: 'A' } }),
    ).rejects.toBeTruthy();
  });

  it('acceptTermsSchema requires a non-empty version (EP-59)', async () => {
    const parsed = await acceptTermsSchema.parseAsync({ body: { version: ' 2026-11-01 ' } });
    expect(parsed.body.version).toBe('2026-11-01');

    for (const body of [{}, { version: '' }, { version: '   ' }, { version: 20261101 }]) {
      expect((await acceptTermsSchema.safeParseAsync({ body })).success).toBe(false);
    }
  });
});
