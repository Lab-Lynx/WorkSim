import { beforeEach, describe, expect, it, vi } from 'vitest';

const tx = {
  user: { updateMany: vi.fn(), findUnique: vi.fn() },
  refreshToken: { updateMany: vi.fn() },
  auditLog: { create: vi.fn() },
};
const $transaction = vi.fn((run: (client: typeof tx) => Promise<unknown>) => run(tx));
vi.mock('../../src/config/db.js', () => ({ prisma: { $transaction } }));

const { disableUser, enableUser } = await import('../../src/services/admin-users.service.js');

/** Search, detail and the real transactions are tested in admin.integration.test.ts. */
describe('admin-users.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tx.user.updateMany.mockResolvedValue({ count: 0 });
  });

  it('TC-80: refuses to disable yourself before it touches the database', async () => {
    await expect(disableUser('a1', 'a1', 'Because')).rejects.toMatchObject({ statusCode: 400 });
    expect($transaction).not.toHaveBeenCalled();
  });

  it('saves the audit row in the same transaction as the change', async () => {
    tx.user.updateMany.mockResolvedValue({ count: 1 });
    await disableUser('a1', 'u1', 'Because');
    await enableUser('a1', 'u1');
    expect(tx.auditLog.create.mock.calls.map(([{ data }]) => [data.action, data.note])).toEqual([
      ['user.disable', 'Because'],
      ['user.enable', null],
    ]);
  });

  it.each([
    ['disableUser', () => disableUser('a1', 'u1', 'Because')],
    ['enableUser', () => enableUser('a1', 'u1')],
  ])('%s: no change is 404 or 409, and writes no audit row', async (_name, run) => {
    tx.user.findUnique.mockResolvedValue(null);
    await expect(run()).rejects.toMatchObject({ statusCode: 404 });
    tx.user.findUnique.mockResolvedValue({ id: 'u1' });
    await expect(run()).rejects.toMatchObject({ statusCode: 409, code: 'ALREADY_DECIDED' });
    expect(tx.auditLog.create).not.toHaveBeenCalled();
    expect(tx.refreshToken.updateMany).not.toHaveBeenCalled();
  });
});
