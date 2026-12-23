import { describe, expect, it } from 'vitest';
import { adminOverviewSchema } from '../../src/validators/admin-overview.validators.js';

const parse = (query: Record<string, unknown>) => adminOverviewSchema.safeParse({ query });

describe('adminOverviewSchema (EP-40)', () => {
  it('accepts nothing, dates and times', () => {
    expect(parse({}).data?.query).toEqual({});
    expect(parse({ from: '2026-11-01', to: '2026-11-01' }).data?.query).toEqual({
      from: new Date('2026-11-01T00:00:00Z'),
      to: new Date('2026-11-01T23:59:59.999Z'),
    });
    expect(parse({ from: '2026-11-01T03:00:00+03:00', to: '2026-11-02' }).data?.query.from).toEqual(
      new Date('2026-11-01T00:00:00Z'),
    );
  });

  it.each([
    { from: 'yesterday' },
    { from: '1' },
    { from: '2026-02-30' },
    { to: '' },
    { from: ['2026-11-01', '2026-11-02'] },
    { from: '2026-11-02', to: '2026-11-01' },
    { from: '2999-01-01' },
    { from: '2020-01-01', to: '2026-01-01' },
  ])('refuses %j', (query) => {
    expect(parse(query).success).toBe(false);
  });
});
