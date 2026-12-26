import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import { shouldRetryQuery, type ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { AdminPaymentDetail } from '@/types';

/** EP-42: one payment with its attempts and the review. */
export function useAdminPayment(id: string): UseQueryResult<AdminPaymentDetail, ApiError> {
  return useQuery<AdminPaymentDetail, ApiError>({
    queryKey: queryKeys.admin.payment(id),
    queryFn: async () => {
      const response = await apiRequest<{ payment: AdminPaymentDetail }>('GET', `/admin/payments/${id}`);
      return response.data.payment;
    },
    retry: shouldRetryQuery,
  });
}
