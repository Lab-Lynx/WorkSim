import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import {
  serializeAdminUser,
  serializeAdminUserDetail,
} from '../../src/serializers/admin-user.serializer.js';

const issuedAt = new Date('2026-12-01T10:00:00Z');
const user = {
  id: 'u1',
  name: 'Abebe',
  email: 'abebe@example.com',
  role: 'user',
  emailVerifiedAt: issuedAt,
  disabledAt: null,
  subscriptions: [{ currentPeriodEnd: issuedAt }],
  certificate: { id: 'c1', publicId: 'p1', issuedAt, revokedAt: null },
  ticketCounts: { assigned: 0, in_progress: 0, submitted_v1: 0, resubmitted: 0, done: 1, abandoned: 0 },
  disabledReason: null,
  payments: [],
  tickets: [
    { id: 't1', templateKey: 'k', status: 'done' as const, tier: 1 as const, finalScore: new Prisma.Decimal('72.50') },
  ],
  averageScore: new Prisma.Decimal('72.5'),
  integrityFlags: [],
  // Must never come out, also when a query selects too much.
  passwordHash: 'SECRET',
};

describe('admin-user.serializer', () => {
  it('gives yes or no in the list, and never a field it does not know', () => {
    const item = serializeAdminUser(user);
    expect(item).toMatchObject({ verified: true, disabled: false, passEndsAt: issuedAt, certificate: true });
    expect(JSON.stringify([item, serializeAdminUserDetail(user)])).not.toContain('SECRET');
    expect(
      serializeAdminUser({ ...user, emailVerifiedAt: null, disabledAt: issuedAt, subscriptions: [], certificate: null }),
    ).toMatchObject({ verified: false, disabled: true, passEndsAt: null, certificate: false });
  });

  it('gives the average with 2 decimals, scores as numbers and the certificate with its status', () => {
    expect(serializeAdminUserDetail(user)).toMatchObject({
      averageScore: '72.50',
      tickets: [{ finalScore: 72.5 }],
      certificate: { id: 'c1', publicId: 'p1', issuedAt, status: 'valid' },
    });
    const revoked = { ...user, averageScore: null, certificate: { ...user.certificate, revokedAt: issuedAt } };
    expect(serializeAdminUserDetail(revoked)).toMatchObject({
      averageScore: null,
      certificate: { status: 'revoked' },
    });
    expect(serializeAdminUserDetail({ ...user, certificate: null }).certificate).toBeNull();
  });
});
