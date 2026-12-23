import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { PAYMENT_INFO_STALE_TIME_MS } from '@/config/app.config';
import { apiRequest } from '@/lib/api/client';
import { shouldRetryQuery, type ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { PaymentInfo } from '@/types';

/** EP-35: price, methods, free tickets and the end of the active pass. */
export function usePaymentInfo(): UseQueryResult<PaymentInfo, ApiError> {
  return useQuery<PaymentInfo, ApiError>({
    queryKey: queryKeys.paymentInfo,
    queryFn: async (): Promise<PaymentInfo> => {
      const response = await apiRequest<PaymentInfo>('GET', '/payments/info');
      return response.data;
    },
    staleTime: PAYMENT_INFO_STALE_TIME_MS,
    retry: shouldRetryQuery,
  });
}
