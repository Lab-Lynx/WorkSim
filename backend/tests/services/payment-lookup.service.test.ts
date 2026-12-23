import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import {
  isUniqueViolation,
  isValidReference,
  normalizeReference,
  PAYMENT_INDEX,
} from '../../src/services/payment-lookup.service.js';

describe('reference format (TC-41)', () => {
  it.each([
    [' ft 2434 5abc ', 'FT24345ABC'],
    ['FT24345ABC', 'FT24345ABC'],
    ['ft\t24345\nabc', 'FT24345ABC'],
  ])('normalizes %j to %s', (raw, expected) => {
    expect(normalizeReference(raw, 'manual_cbe')).toBe(expected);
    expect(normalizeReference(raw, 'manual_telebirr')).toBe(expected);
  });

  it('keeps the case of a CBE Receipt ID, but not of a Telebirr number', () => {
    expect(normalizeReference(' fHCxy ExampleRcpt1 ', 'manual_cbe')).toBe('fHCxyExampleRcpt1');
    expect(normalizeReference('det8fjguj4', 'manual_telebirr')).toBe('DET8FJGUJ4');
  });

  it.each([
    ['ABCDE', false],
    ['ABCDE1', true],
    ['fHCxyExampleRcpt1', true],
    ['A'.repeat(40), true],
    ['A'.repeat(41), false],
    ['ABC-1234', false],
    ['ABC123é', false],
    ['', false],
  ])('checks %j: %s', (reference, valid) => {
    expect(isValidReference(reference)).toBe(valid);
  });
});

describe('isUniqueViolation', () => {
  const violation = (index: string, code = 'P2002') =>
    new Prisma.PrismaClientKnownRequestError('failed', {
      code,
      clientVersion: 'test',
      meta: { driverAdapterError: { cause: { originalMessage: `violates "${index}"` } } },
    });

  it('matches only the named index', () => {
    const error = violation(PAYMENT_INDEX.referenceClaimedOnce);
    expect(isUniqueViolation(error, PAYMENT_INDEX.referenceClaimedOnce)).toBe(true);
    expect(isUniqueViolation(error, PAYMENT_INDEX.oneOpenIntent)).toBe(false);
  });

  it('ignores other errors', () => {
    expect(isUniqueViolation(new Error(PAYMENT_INDEX.oneOpenIntent), PAYMENT_INDEX.oneOpenIntent)).toBe(false);
    expect(
      isUniqueViolation(violation(PAYMENT_INDEX.oneOpenIntent, 'P2003'), PAYMENT_INDEX.oneOpenIntent),
    ).toBe(false);
  });
});
