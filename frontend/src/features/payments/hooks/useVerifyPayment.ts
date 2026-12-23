import {
  useMutation,
  useQueryClient,
  type QueryClient,
  type UseMutationResult,
} from '@tanstack/react-query';
import { PAYMENT_VERIFY_MAX_WAIT_MS } from '@/config/app.config';
import { apiRequest } from '@/lib/api/client';
import type { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { Payment, Subscription, VerifyPaymentResult } from '@/types';

export interface VerifyPaymentInput {
  intentId: string;
  reference: string;
}

const HTTP_ACCEPTED = 202;

const refreshPaymentData = (queryClient: QueryClient) =>
  Promise.all(
    [
      queryKeys.currentIntent,
      queryKeys.payments,
      queryKeys.paymentInfo,
      queryKeys.subscription,
      queryKeys.me,
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey }))
  );

/** EP-37: sends the bank reference. 200 means paid, 202 means that a person will check it. */
export function useVerifyPayment(): UseMutationResult<
  VerifyPaymentResult,
  ApiError,
  VerifyPaymentInput
> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ intentId, reference }): Promise<VerifyPaymentResult> => {
      const { statusCode, data } = await apiRequest<{
        payment: Payment;
        subscription: Subscription;
      }>('POST', `/payments/intents/${intentId}/verify`, {
        body: { reference },
        timeoutMs: PAYMENT_VERIFY_MAX_WAIT_MS,
      });
      return statusCode === HTTP_ACCEPTED
        ? { state: 'under_review', payment: data.payment }
        : { state: 'succeeded', payment: data.payment, subscription: data.subscription };
    },
    retry: false,
    onSuccess: () => refreshPaymentData(queryClient),
    // After a timeout or a conflict the server may already have decided, so ask it.
    onError: (error) =>
      error.kind !== 'api' || error.status === 409 ? refreshPaymentData(queryClient) : undefined,
  });
}
