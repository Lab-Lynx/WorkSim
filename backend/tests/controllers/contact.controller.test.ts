import { beforeEach, describe, expect, it, vi } from 'vitest';

const createContactMessage = vi.fn();
vi.mock('../../src/services/contact.service.js', () => ({ createContactMessage }));

const controller = await import('../../src/controllers/contact.controller.js');

const call = async (body: unknown) => {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  await controller.createContactMessage({ body } as never, res as never, next);
  return { res, next };
};

describe('contact.controller (EP-65)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('answers 201', async () => {
    const { res } = await call({ message: 'Hi' });
    expect(createContactMessage).toHaveBeenCalledWith({ message: 'Hi' });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ data: { received: true } }));
  });

  it('does not say "received" after an error', async () => {
    createContactMessage.mockRejectedValueOnce(new Error('db down'));
    const { res, next } = await call({});
    expect(next).toHaveBeenCalledWith(expect.any(Error));
    expect(res.json).not.toHaveBeenCalled();
  });
});
