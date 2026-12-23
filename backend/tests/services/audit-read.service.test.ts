import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = { auditLog: { findMany: vi.fn() }, user: { findMany: vi.fn() } };
vi.mock('../../src/config/db.js', () => ({ prisma: db }));

const service = await import('../../src/services/audit-read.service.js');

const row = (id: string, actorId: string | null) => ({
  id,
  actorId,
  action: 'user.disable',
  targetType: 'user',
  targetId: 'u',
  note: null,
  createdAt: new Date('2026-12-01T10:00:00Z'),
});

/** The queries themselves run on a real database in admin.integration.test.ts. */
describe('audit-read.service (EP-50)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.user.findMany.mockResolvedValue([{ id: 'a1', name: 'Ada' }]);
  });

  it('TC-77: can only read', () => {
    expect(Object.keys(service)).toEqual(['listAuditLog']);
  });

  it('adds the actor, or null when there is none or the user is gone', async () => {
    db.auditLog.findMany.mockResolvedValue([row('3', 'a1'), row('2', 'gone'), row('1', null)]);
    const { items } = await service.listAuditLog({ limit: 20 });
    expect(items.map((item) => item.actor)).toEqual([{ id: 'a1', name: 'Ada' }, null, null]);
    expect(items[0]).not.toHaveProperty('actorId');
  });

  it('gives a next cursor only when there are more rows than the limit', async () => {
    db.auditLog.findMany.mockResolvedValue([row('3', null), row('2', null), row('1', null)]);
    expect(await service.listAuditLog({ limit: 2 })).toMatchObject({
      items: [{ id: '3' }, { id: '2' }],
      nextCursor: '2',
    });
    expect((await service.listAuditLog({ limit: 3 })).nextCursor).toBeNull();
  });
});
