import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import { shouldRetryQuery, type ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { CertificateEligibility } from '@/types';

/** EP-51: progress to the certificate. Show the `missing` sentences as they are. */
export function useCertificateEligibility(): UseQueryResult<CertificateEligibility, ApiError> {
  return useQuery<CertificateEligibility, ApiError>({
    queryKey: queryKeys.certificateEligibility,
    queryFn: async (): Promise<CertificateEligibility> => {
      const response = await apiRequest<CertificateEligibility>('GET', '/certificates/eligibility');
      return response.data;
    },
    retry: shouldRetryQuery,
  });
}
