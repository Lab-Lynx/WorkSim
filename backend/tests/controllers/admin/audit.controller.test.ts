import { beforeEach, describe, expect, it, vi } from 'vitest';

const listAuditLog = vi.fn();
vi.mock('../../../src/services/audit-read.service.js', () => ({ listAuditLog }));

const controller = await import('../../../src/controllers/admin/audit.controller.js');

const call = async (req: object) => {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  await controller.listAuditLog(req as never, res as never, next);
  return { res, next };
};

describe('admin/audit.controller (EP-50)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('passes the checked query on, and gives the page with its cursor', async () => {
    const page = { items: [{ id: 'a' }], nextCursor: 'a' };
    listAuditLog.mockResolvedValue(page);
    const { res } = await call({ validatedQuery: { limit: 1 }, query: { limit: 'raw' } });
    expect(listAuditLog).toHaveBeenCalledWith({ limit: 1 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true, data: page }));
  });

  it('passes a service error on', async () => {
    const error = new Error('db down');
    listAuditLog.mockRejectedValue(error);
    expect((await call({ validatedQuery: { limit: 1 } })).next).toHaveBeenCalledWith(error);
  });
});
