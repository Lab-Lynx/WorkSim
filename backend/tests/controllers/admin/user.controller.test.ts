import { beforeEach, describe, expect, it, vi } from 'vitest';

const service = { listUsers: vi.fn(), getUserDetail: vi.fn(), disableUser: vi.fn(), enableUser: vi.fn() };
vi.mock('../../../src/services/admin-users.service.js', () => service);

const controller = await import('../../../src/controllers/admin/user.controller.js');

const call = async (handler: keyof typeof controller, req: object) => {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  await controller[handler](req as never, res as never, next);
  return { res, next };
};

const summary = {
  id: 'u1',
  name: null,
  email: 'u1@example.com',
  role: 'user',
  emailVerifiedAt: null,
  disabledAt: null,
  subscriptions: [],
  certificate: null,
  ticketCounts: { done: 1 },
};

/** The answers themselves are tested in admin.integration.test.ts. */
describe('admin/user.controller', () => {
  beforeEach(() => vi.clearAllMocks());

  it('EP-45: passes the checked query on, and gives the page with its cursor', async () => {
    service.listUsers.mockResolvedValue({ items: [summary], nextCursor: 'u1' });
    const { res } = await call('listUsers', { validatedQuery: { q: 'a', limit: 1 }, query: { q: 'raw' } });
    expect(service.listUsers).toHaveBeenCalledWith({ q: 'a', limit: 1 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json.mock.calls[0]![0].data).toMatchObject({
      items: [{ id: 'u1', verified: false, disabled: false }],
      nextCursor: 'u1',
    });
  });

  it('EP-46: passes a 404 on', async () => {
    const error = new Error('User not found');
    service.getUserDetail.mockRejectedValue(error);
    const { res, next } = await call('getUser', { params: { userId: 'u1' } });
    expect(next).toHaveBeenCalledWith(error);
    expect(res.json).not.toHaveBeenCalled();
  });

  it('EP-47 and EP-48: the actor is the signed-in admin, never the body', async () => {
    const req = { user: { id: 'admin' }, params: { userId: 'u1' }, body: { reason: 'Because', adminId: 'x' } };
    expect((await call('disableUser', req)).res.json.mock.calls[0]![0].data).toEqual({ disabled: true });
    expect(service.disableUser).toHaveBeenCalledWith('admin', 'u1', 'Because');

    const enabled = await call('enableUser', { ...req, body: undefined });
    expect(enabled.res.json.mock.calls[0]![0].data).toEqual({ enabled: true });
    expect(service.enableUser).toHaveBeenCalledWith('admin', 'u1', undefined);
  });

  it.each(['disableUser', 'enableUser'] as const)('%s refuses a request without a user', async (handler) => {
    const { next } = await call(handler, { params: { userId: 'u1' }, body: { reason: 'Because' } });
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
    expect(service[handler]).not.toHaveBeenCalled();
  });
});
