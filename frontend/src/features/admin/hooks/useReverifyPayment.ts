import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import type { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';

export interface ReverifyResponse {
  /** 'verified' means the pass was started; otherwise the payment stays in review. */
  state: 'verified' | 'under_review';
  /** The verifier's latest outcome, e.g. 'verified', 'provider_unavailable', 'not_found'. */
  outcome: string;
}

/**
 * EP-67: ask Verify.ET to check this payment again, on the admin's command. Returns what the
 * re-check found so the page can tell the reviewer. The lists, detail and audit log reload after.
 */
export const useReverifyPayment = (paymentId: string) => {
  const queryClient = useQueryClient();
  return useMutation<ReverifyResponse, ApiError, void>({
    mutationFn: async () => {
      const res = await apiRequest<ReverifyResponse>(
        'POST',
        `/admin/payments/${paymentId}/reverify`,
      );
      return res.data;
    },
    retry: false,
    onSettled: () =>
      Promise.all(
        [
          queryKeys.admin.paymentLists,
          queryKeys.admin.payment(paymentId),
          queryKeys.admin.auditLogs,
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
  });
};
