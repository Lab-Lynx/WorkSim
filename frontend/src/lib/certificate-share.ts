import { ROUTES } from '@/constants';
import type { MyCertificate } from '@/types';

export const CERTIFICATE_NAME = 'WorkSim Practice Certificate';
const ISSUER = 'WorkSim';

export function getPublicCertificateUrl(
  publicId: string,
  origin: string = window.location.origin
): string {
  return `${origin}${ROUTES.VERIFY_CERTIFICATE.replace(':publicId', encodeURIComponent(publicId))}`;
}

/** LinkedIn's "Add licenses & certifications" form, filled in. Only public fields are sent. */
export function getLinkedInUrl({ url, issuedAt }: Pick<MyCertificate, 'url' | 'issuedAt'>): string {
  const issued = new Date(issuedAt);
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: CERTIFICATE_NAME,
    organizationName: ISSUER,
    issueYear: String(issued.getUTCFullYear()),
    issueMonth: String(issued.getUTCMonth() + 1),
    certUrl: url,
    certId: url.split('/').pop() ?? '',
  });
  return `https://www.linkedin.com/profile/add?${params}`;
}
