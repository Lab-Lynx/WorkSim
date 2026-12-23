import {
  useMutation,
  useQueryClient,
  type QueryKey,
  type UseMutationResult,
} from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import type { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';

/**
 * One admin decision. The lists, the detail page and the audit log load again after it, also after
 * an error: ALREADY_DECIDED means that another admin was faster and this page is out of date.
 */
export function useAdminAction<TInput>(
  path: string,
  toBody: (input: TInput) => Record<string, string | undefined>,
  refresh: readonly QueryKey[]
): UseMutationResult<void, ApiError, TInput> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input): Promise<void> => {
      await apiRequest<unknown>('POST', path, { body: toBody(input) });
    },
    retry: false,
    onSettled: () =>
      Promise.all(
        [...refresh, queryKeys.admin.auditLogs].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey })
        )
      ),
  });
}
