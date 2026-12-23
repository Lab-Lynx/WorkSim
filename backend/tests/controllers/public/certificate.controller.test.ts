import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import ApiError from '../../../src/utils/ApiError.js';

const findPublic = vi.fn();

vi.mock('../../../src/services/certificate.service.js', () => ({
  getPublicCertificate: findPublic,
}));

const { getPublicCertificate, setPrivacyHeaders } =
  await import('../../../src/controllers/public/certificate.controller.js');

const request = { params: { publicId: 'public-1' } };
const response = () => ({ status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() });

describe('public certificate.controller (EP-54)', () => {
  it('answers 200 with the public view at the top level of data', async () => {
    findPublic.mockResolvedValue({
      userId: 'private-user-id',
      publicId: 'public-1',
      displayName: 'Abebe',
      issuedAt: new Date('2026-11-01T08:00:00.000Z'),
      taskCount: 5,
      averageScore: new Prisma.Decimal(80),
      rubricAverages: {},
      stacks: [],
      concepts: [],
      taskSummaries: [],
      revokedAt: null,
      revokedReason: null,
    });
    const res = response();
    await getPublicCertificate(request as never, res as never, vi.fn());

    expect(findPublic).toHaveBeenCalledWith('public-1');
    expect(res.status).toHaveBeenCalledWith(200);
    const { data } = res.json.mock.calls[0]![0];
    expect(data).toMatchObject({ status: 'valid', displayName: 'Abebe', averageScore: '80.00' });
    expect(JSON.stringify(data)).not.toContain('private-user-id');
  });

  it('passes a 404 on', async () => {
    const notFound = new ApiError(404, 'Certificate not found');
    findPublic.mockRejectedValue(notFound);
    const next = vi.fn();
    await getPublicCertificate(request as never, response() as never, next);
    expect(next).toHaveBeenCalledWith(notFound);
  });

  it('sets the headers that stop caches and search engines', () => {
    const res = response();
    const next = vi.fn();
    setPrivacyHeaders({} as never, res as never, next);
    expect(Object.fromEntries(res.setHeader.mock.calls)).toEqual({
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    });
    expect(next).toHaveBeenCalledWith();
  });
});
