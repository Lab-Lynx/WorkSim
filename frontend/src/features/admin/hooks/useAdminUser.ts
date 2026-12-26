import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import { shouldRetryQuery, type ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { AdminUserDetail } from '@/types';

/** EP-46: one user with tickets, payments and certificate. */
export function useAdminUser(id: string): UseQueryResult<AdminUserDetail, ApiError> {
  return useQuery<AdminUserDetail, ApiError>({
    queryKey: queryKeys.admin.user(id),
    queryFn: async () => {
      const response = await apiRequest<{ user: AdminUserDetail }>('GET', `/admin/users/${id}`);
      return response.data.user;
    },
    retry: shouldRetryQuery,
  });
}
