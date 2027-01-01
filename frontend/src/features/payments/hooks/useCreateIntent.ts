import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import type { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { PaymentIntent, PaymentMethod, UUID } from '@/types';

export interface CreateIntentInput {
  method: PaymentMethod;
  /** Which account of the method to pay into. Null lets the server choose. */
  payeeAccountId?: UUID | null;
}

/** EP-36: opens a payment request (201), or returns the one that is already open (200). */
export function useCreateIntent(): UseMutationResult<PaymentIntent, ApiError, CreateIntentInput> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ method, payeeAccountId }): Promise<PaymentIntent> => {
      const response = await apiRequest<{ intent: PaymentIntent }>('POST', '/payments/intents', {
        body: payeeAccountId ? { method, payeeAccountId } : { method },
      });
      return response.data.intent;
    },
    retry: false,
    onSuccess: (intent) => queryClient.setQueryData(queryKeys.currentIntent, intent),
  });
}
