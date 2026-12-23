import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import type { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { PaymentIntent, PaymentMethod } from '@/types';

/** EP-36: opens a payment request (201), or returns the one that is already open (200). */
export function useCreateIntent(): UseMutationResult<PaymentIntent, ApiError, PaymentMethod> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (method): Promise<PaymentIntent> => {
      const response = await apiRequest<{ intent: PaymentIntent }>('POST', '/payments/intents', {
        body: { method },
      });
      return response.data.intent;
    },
    retry: false,
    onSuccess: (intent) => queryClient.setQueryData(queryKeys.currentIntent, intent),
  });
}
