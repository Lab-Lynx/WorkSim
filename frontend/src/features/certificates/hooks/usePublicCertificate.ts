import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import { shouldRetryQuery, type ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { PublicCertificate } from '@/types';

/** EP-54. Visitors are not signed in, so a session refresh is never tried. */
export function usePublicCertificate(publicId: string): UseQueryResult<PublicCertificate, ApiError> {
  return useQuery<PublicCertificate, ApiError>({
    queryKey: queryKeys.publicCertificate(publicId),
    queryFn: async (): Promise<PublicCertificate> => {
      const response = await apiRequest<PublicCertificate>('GET', `/public/certificates/${encodeURIComponent(publicId)}`, {
        skipAuthRefresh: true,
      });
      return response.data;
    },
    retry: shouldRetryQuery,
  });
}
