import { beforeEach, describe, expect, it, vi } from 'vitest';

const listContactMessages = vi.fn();
vi.mock('../../../src/services/contact.service.js', () => ({ listContactMessages }));

const controller = await import('../../../src/controllers/admin/contact.controller.js');

const call = async (req: object) => {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  await controller.listContactMessages(req as never, res as never, next);
  return { res, next };
};

describe('admin/contact.controller (EP-66)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('passes the checked query on, and gives the page with its cursor', async () => {
    const page = { items: [{ id: 'c1' }], nextCursor: 'c1' };
    listContactMessages.mockResolvedValue(page);
    const { res } = await call({ validatedQuery: { limit: 1 }, query: { limit: 'raw' } });
    expect(listContactMessages).toHaveBeenCalledWith({ limit: 1 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true, data: page }));
  });

  it('passes a service error on', async () => {
    const error = new Error('db down');
    listContactMessages.mockRejectedValue(error);
    expect((await call({ validatedQuery: { limit: 1 } })).next).toHaveBeenCalledWith(error);
  });
});
