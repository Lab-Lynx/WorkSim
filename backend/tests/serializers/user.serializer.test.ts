import { describe, expect, it } from 'vitest';
import { serializeUser } from '../../src/serializers/user.serializer.js';

describe('serializeUser', () => {
  it('returns exactly the public User fields, never hashes or disable reasons', () => {
    const createdAt = new Date('2026-01-02T03:04:05.000Z');
    const verifiedAt = new Date('2026-01-03T00:00:00.000Z');

    const result = serializeUser({
      id: 'user-1',
      name: 'Ada',
      email: 'ada@example.com',
      role: 'user',
      emailVerifiedAt: verifiedAt,
      createdAt,
      termsAcceptedAt: verifiedAt,
      termsVersion: '2026-11-01',
      passwordHash: 'secret',
      disabledReason: 'spam',
    } as Parameters<typeof serializeUser>[0]);

    expect(Object.keys(result).sort()).toEqual(
      [
        'createdAt',
        'email',
        'emailVerifiedAt',
        'id',
        'name',
        'role',
        'termsAcceptedAt',
        'termsVersion',
      ].sort(),
    );
    expect(result).toEqual({
      id: 'user-1',
      name: 'Ada',
      email: 'ada@example.com',
      role: 'user',
      emailVerifiedAt: verifiedAt.toISOString(),
      createdAt: createdAt.toISOString(),
      termsAcceptedAt: verifiedAt.toISOString(),
      termsVersion: '2026-11-01',
    });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('serializes null emailVerifiedAt, name and terms', () => {
    const createdAt = new Date('2026-01-02T03:04:05.000Z');

    expect(
      serializeUser({
        id: 'user-2',
        name: null,
        email: 'b@example.com',
        role: 'user',
        emailVerifiedAt: null,
        createdAt,
        termsAcceptedAt: null,
        termsVersion: null,
      }),
    ).toMatchObject({
      name: null,
      emailVerifiedAt: null,
      createdAt: createdAt.toISOString(),
      termsAcceptedAt: null,
      termsVersion: null,
    });
  });
});
