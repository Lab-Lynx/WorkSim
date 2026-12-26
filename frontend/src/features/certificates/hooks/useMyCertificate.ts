import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import { shouldRetryQuery, type ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { MyCertificate } from '@/types';

/** EP-53: my certificate, or null. */
export function useMyCertificate(): UseQueryResult<MyCertificate | null, ApiError> {
  return useQuery<MyCertificate | null, ApiError>({
    queryKey: queryKeys.myCertificate,
    queryFn: async (): Promise<MyCertificate | null> => {
      const response = await apiRequest<{ certificate: MyCertificate | null }>('GET', '/certificates/me');
      return response.data.certificate;
    },
    retry: shouldRetryQuery,
  });
}
