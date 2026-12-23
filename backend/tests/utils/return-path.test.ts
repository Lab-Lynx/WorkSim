import { describe, expect, it } from 'vitest';
import { safeReturnPath } from '../../src/utils/return-path.js';

describe('safeReturnPath', () => {
  it.each(['/', '/tickets/1', '/billing?tab=a&next=http://x.y#top'])('keeps %s', (path) => {
    expect(safeReturnPath(path)).toBe(path);
  });

  it.each([
    '',
    'tickets',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/a\\b',
    '/.//evil.example',
    '/\t/evil.example',
    '/\n',
    'javascript:alert(1)',
    `/${'a'.repeat(600)}`,
    ['/a'],
    undefined,
  ])('refuses %j', (value) => {
    expect(safeReturnPath(value)).toBeNull();
  });
});
