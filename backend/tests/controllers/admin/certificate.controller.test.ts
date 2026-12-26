import { beforeEach, describe, expect, it, vi } from 'vitest';

const revokeCertificate = vi.fn();
vi.mock('../../../src/services/certificate.service.js', () => ({ revokeCertificate }));

const controller = await import('../../../src/controllers/admin/certificate.controller.js');

const call = async (req: object) => {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  await controller.revokeCertificate(req as never, res as never, next);
  return { res, next };
};
const req = {
  user: { id: 'admin-1' },
  params: { certificateId: 'cert-1' },
  body: { reason: 'Copied work' },
};

describe('admin/certificate.controller (EP-49)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('revokes in the name of the signed-in admin and does not send the certificate row', async () => {
    revokeCertificate.mockResolvedValue({ id: 'cert-1', userId: 'u1', revokedReason: 'Copied work' });
    const { res } = await call(req);
    expect(revokeCertificate).toHaveBeenCalledWith('admin-1', 'cert-1', 'Copied work');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ data: { revoked: true } }));
  });

  it('passes a service error on, and refuses a request without a user', async () => {
    const error = new Error('db down');
    revokeCertificate.mockRejectedValue(error);
    expect((await call(req)).next).toHaveBeenCalledWith(error);
    expect((await call({ ...req, user: undefined })).next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401 }),
    );
  });
});
