import { beforeEach, describe, expect, it, vi } from 'vitest';

const createFeedback = vi.fn();
vi.mock('../../src/services/feedback.service.js', () => ({ createFeedback }));

const controller = await import('../../src/controllers/feedback.controller.js');

const call = async (req: unknown) => {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  await controller.createFeedback(req as never, res as never, next);
  return { res, next };
};

describe('feedback.controller (EP-55)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('stores the feedback of the signed-in user and answers 201', async () => {
    const body = { message: 'Nice app', page: '/tickets' };
    const { res } = await call({ user: { id: 'user-1' }, body });

    expect(createFeedback).toHaveBeenCalledWith('user-1', body);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ data: { received: true } }));
  });

  it('passes a service error on and does not say it was received', async () => {
    const error = new Error('db down');
    createFeedback.mockRejectedValueOnce(error);
    const { res, next } = await call({ user: { id: 'user-1' }, body: { message: 'a' } });

    expect(next).toHaveBeenCalledWith(error);
    expect(res.json).not.toHaveBeenCalled();
  });

  it('refuses a request without a user', async () => {
    const { next } = await call({ body: { message: 'a' } });
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
    expect(createFeedback).not.toHaveBeenCalled();
  });
});
