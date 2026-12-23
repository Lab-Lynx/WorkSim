import { describe, expect, it } from 'vitest';
import { CERTIFICATE_NAME, getLinkedInUrl, getPublicCertificateUrl } from '@/lib/certificate-share';

describe('certificate share links', () => {
  it('builds the public link', () => {
    expect(getPublicCertificateUrl('abc_123', 'https://worksim.test')).toBe(
      'https://worksim.test/verify/abc_123'
    );
  });

  it('fills in the LinkedIn form with public fields only', () => {
    const certificate = {
      url: 'https://worksim.test/verify/abc_123',
      issuedAt: '2026-12-01T10:00:00.000Z',
      displayName: 'Private Name',
    };
    const url = new URL(getLinkedInUrl(certificate));

    expect(url.origin + url.pathname).toBe('https://www.linkedin.com/profile/add');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      startTask: 'CERTIFICATION_NAME',
      name: CERTIFICATE_NAME,
      organizationName: 'WorkSim',
      issueYear: '2026',
      issueMonth: '12',
      certUrl: 'https://worksim.test/verify/abc_123',
      certId: 'abc_123',
    });
  });
});
