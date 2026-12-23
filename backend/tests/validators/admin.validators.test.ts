import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  adminUserParamsSchema,
  disableUserSchema,
  enableUserSchema,
  listAuditLogSchema,
  listUsersSchema,
} from '../../src/validators/admin.validators.js';

const params = { userId: randomUUID() };

describe('admin.validators', () => {
  it('listUsersSchema trims q and has a default limit', () => {
    expect(listUsersSchema.parse({ query: {} }).query).toEqual({ limit: 20 });
    expect(listUsersSchema.parse({ query: { q: ' a\u0000b ', limit: '50', other: 'x' } }).query).toEqual({
      q: 'ab',
      limit: 50,
    });
    expect(listUsersSchema.safeParse({ query: { q: ` ${'a'.repeat(100)} ` } }).success).toBe(true);
  });

  it.each([
    { q: 'a'.repeat(101) },
    { q: ['a', 'b'] },
    { limit: '0' },
    { limit: '51' },
    { limit: 'x' },
    { cursor: 'nope' },
  ])('listUsersSchema refuses %j', (query) => {
    expect(listUsersSchema.safeParse({ query }).success).toBe(false);
  });

  it('listAuditLogSchema accepts only actions that the app writes', () => {
    for (const action of ['payment.approve', 'user.disable', 'certificate.revoke', undefined]) {
      expect(listAuditLogSchema.safeParse({ query: { action } }).success).toBe(true);
    }
    for (const query of [{ action: 'user.delete' }, { action: 'USER_DISABLE' }, { action: '' }, { limit: '51' }]) {
      expect(listAuditLogSchema.safeParse({ query }).success).toBe(false);
    }
  });

  it('disableUserSchema needs a reason of 5 to 500 characters, and keeps nothing else', () => {
    const parse = (body: unknown) => disableUserSchema.safeParse({ params, body });
    expect(parse({ reason: ' abcde ', role: 'admin' }).data?.body).toEqual({ reason: 'abcde' });
    expect(parse({ reason: 'a'.repeat(500) }).success).toBe(true);
    for (const body of [undefined, {}, { reason: 'abcd ' }, { reason: 'a'.repeat(501) }, { reason: 12345 }]) {
      expect(parse(body).success).toBe(false);
    }
  });

  it('enableUserSchema works without a body, but checks a reason that is given', () => {
    const parse = (body: unknown) => enableUserSchema.safeParse({ params, body });
    expect(parse(undefined).data?.body).toEqual({});
    expect(parse({ reason: ' Mistake ' }).data?.body).toEqual({ reason: 'Mistake' });
    expect(parse({ reason: 'abc' }).success).toBe(false);
  });

  it('every user route needs a UUID', () => {
    for (const schema of [adminUserParamsSchema, disableUserSchema, enableUserSchema]) {
      const body = { reason: 'abcde' };
      expect(schema.safeParse({ params, body }).success).toBe(true);
      expect(schema.safeParse({ params: { userId: '1' }, body }).success).toBe(false);
    }
  });
});
