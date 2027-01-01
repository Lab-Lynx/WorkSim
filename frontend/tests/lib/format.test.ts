import { describe, expect, it } from 'vitest';
import { formatPercent, formatAmount, formatCountdown, formatDate, formatDateTime, formatScore, formatSince } from '@/lib/format';

describe('format helpers', () => {
  describe('formatDate', () => {
    it('formats a valid ISO date in the browser timezone', () => {
      expect(formatDate('2026-09-19T14:05:00.000Z')).toMatch(/19 Sep 2026|18 Sep 2026/);
    });

    it.each(['', 'not-a-date', null, undefined])(
      'returns an em dash for invalid date %j',
      (value) => {
        expect(formatDate(value)).toBe('—');
      }
    );
  });

  describe('formatDateTime', () => {
    it('formats a valid ISO date with 24-hour time in the browser timezone', () => {
      const iso = '2026-09-19T14:05:00.000Z';
      const date = new Date(iso);
      const expectedHour = String(date.getHours()).padStart(2, '0');
      const expectedMinute = String(date.getMinutes()).padStart(2, '0');
      const expectedMonth = date.toLocaleString('en-US', { month: 'short' });
      expect(formatDateTime(iso)).toBe(
        `${date.getDate()} ${expectedMonth} ${date.getFullYear()}, ${expectedHour}:${expectedMinute}`
      );
    });

    it.each(['', 'not-a-date', null, undefined])(
      'returns an em dash for invalid date %j',
      (value) => {
        expect(formatDateTime(value)).toBe('—');
      }
    );
  });

  describe('formatAmount', () => {
    it('drops empty cents, keeps real ones, and adds the currency', () => {
      expect(formatAmount('450.00')).toBe('450 ETB');
      expect(formatAmount('450.50', 'ETB')).toBe('450.50 ETB');
      expect(formatAmount('0001.2300', 'USD')).toBe('0001.2300 USD');
      expect(formatAmount('100', 'ETB')).toBe('100 ETB');
    });
  });

  describe('formatCountdown', () => {
    const now = Date.parse('2026-12-01T10:00:00.000Z');

    it.each([
      ['2026-12-01T10:04:59.000Z', '4:59'],
      ['2026-12-01T11:05:09.000Z', '1:05:09'],
      ['2026-12-01T10:00:00.400Z', '0:01'],
      ['2026-12-01T09:00:00.000Z', '0:00'],
    ])('shows the time until %s as %s', (expiresAt, text) => {
      expect(formatCountdown(expiresAt, now)).toBe(text);
    });

    it.each([null, undefined, 'soon'])('returns null for %j', (value) => {
      expect(formatCountdown(value, now)).toBeNull();
    });
  });

  describe('formatSince', () => {
    const now = Date.parse('2026-12-01T10:00:00.000Z');

    it.each([
      ['2026-12-01T09:42:00.000Z', '18 minutes'],
      ['2026-12-01T09:59:30.000Z', '0 minutes'],
      ['2026-12-01T09:00:00.000Z', '1 hour'],
      ['2026-12-01T03:00:00.000Z', '7 hours'],
      ['2026-11-30T10:00:00.000Z', '1 day'],
      ['2026-11-27T22:00:00.000Z', '3 days'],
      ['2026-12-01T10:05:00.000Z', '0 minutes'],
    ])('says %s was %s ago', (iso, text) => {
      expect(formatSince(iso, now)).toBe(text);
    });

    it.each([null, undefined, 'a while back'])('returns null for %j', (value) => {
      expect(formatSince(value, now)).toBeNull();
    });
  });

  describe('formatScore', () => {
    it.each([
      [0, '0'],
      [42, '42'],
      [42.5, '42.5'],
      [100.04, '100'],
      [100.05, '100.1'],
      [-1.25, '-1.3'],
    ])('formats %j for display without rubric arithmetic', (value, expected) => {
      expect(formatScore(value)).toBe(expected);
    });
  });

  it('formats a share as a percent', () => {
    expect([0, 0.256, 1].map(formatPercent)).toEqual(['0%', '26%', '100%']);
  });

  it('groups the thousands of an amount and keeps the cents', () => {
    expect(formatAmount('1234567.50')).toBe('1,234,567.50 ETB');
    expect(formatAmount('450.00')).toBe('450 ETB');
  });
});
