import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import { shouldRetryQuery, type ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { PaymentIntent } from '@/types';

/** EP-38: the open payment request, or null. */
export function useCurrentIntent(): UseQueryResult<PaymentIntent | null, ApiError> {
  return useQuery<PaymentIntent | null, ApiError>({
    queryKey: queryKeys.currentIntent,
    queryFn: async (): Promise<PaymentIntent | null> => {
      const response = await apiRequest<{ intent: PaymentIntent | null }>('GET', '/payments/intents/current');
      return response.data.intent;
    },
    // The user leaves for the bank app and comes back.
    refetchOnWindowFocus: 'always',
    retry: shouldRetryQuery,
  });
}
