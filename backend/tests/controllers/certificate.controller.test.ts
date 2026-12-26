import { Prisma, type Certificate } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getCertificateProgress = vi.fn();
const claimCertificateInService = vi.fn();
const getMyCertificateFromService = vi.fn();

vi.mock('../../src/services/certificate.service.js', () => ({
  getCertificateProgress,
  claimCertificate: claimCertificateInService,
  getMyCertificate: getMyCertificateFromService,
}));

const { claimCertificate, getEligibility, getMyCertificate } =
  await import('../../src/controllers/certificate.controller.js');

const certificate: Certificate = {
  id: 'certificate-1',
  userId: 'user-1',
  publicId: 'public-1',
  displayName: 'Abebe',
  issuedAt: new Date('2026-11-01T08:00:00.000Z'),
  taskCount: 5,
  averageScore: new Prisma.Decimal(80),
  rubricAverages: {
    requirementsMet: 80,
    correctnessTests: 80,
    codeQuality: 80,
    problemSolving: 80,
  },
  stacks: [],
  concepts: [],
  taskSummaries: [],
  policyVersion: 1,
  revokedAt: null,
  revokedReason: null,
};

const call = async (handler: typeof getEligibility, req: unknown) => {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  await handler(req as never, res as never, next);
  return {
    status: res.status.mock.calls[0]?.[0],
    data: res.json.mock.calls[0]?.[0]?.data,
    error: next.mock.calls[0]?.[0],
  };
};

describe('certificate.controller', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('EP-51: answers 200 with the progress of the caller at the top level of data', async () => {
    getCertificateProgress.mockResolvedValue({
      eligibility: {
        eligible: false,
        average: new Prisma.Decimal(70),
        missing: ['You need 5 more tasks.'],
        tasks: [],
      },
      certificate: null,
    });
    const { status, data } = await call(getEligibility, { user: { id: 'user-1' } });
    expect(getCertificateProgress).toHaveBeenCalledWith('user-1');
    expect(status).toBe(200);
    expect(data).toMatchObject({ eligible: false, average: '70.00', certificate: null });
  });

  it('EP-52: claims for the caller with the given name and answers 201', async () => {
    claimCertificateInService.mockResolvedValue(certificate);
    const { status, data } = await call(claimCertificate, {
      user: { id: 'user-1' },
      body: { displayName: 'Abebe' },
    });
    expect(claimCertificateInService).toHaveBeenCalledWith('user-1', 'Abebe');
    expect(status).toBe(201);
    expect(data.certificate).toMatchObject({ publicId: 'public-1', displayName: 'Abebe' });
  });

  it('EP-53: answers 200 with the certificate, or null', async () => {
    getMyCertificateFromService.mockResolvedValue(certificate);
    const mine = await call(getMyCertificate, { user: { id: 'user-1' } });
    expect(mine.status).toBe(200);
    expect(mine.data.certificate).toMatchObject({
      status: 'valid',
      url: expect.stringContaining('/verify/public-1'),
    });

    getMyCertificateFromService.mockResolvedValue(null);
    expect((await call(getMyCertificate, { user: { id: 'user-1' } })).data).toEqual({
      certificate: null,
    });
  });

  it.each([
    ['getEligibility', getEligibility],
    ['claimCertificate', claimCertificate],
    ['getMyCertificate', getMyCertificate],
  ])('%s gives 401 without a user', async (_name, handler) => {
    expect((await call(handler, { body: {} })).error).toMatchObject({ statusCode: 401 });
  });
});
