import { useMutation, type UseMutationResult } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import type { ApiError } from '@/lib/api/errors';
import type { ContactInput } from '@/schemas/contact.schemas';

/** EP-65. Works without a login. */
export function useSendContact(): UseMutationResult<void, ApiError, ContactInput> {
  return useMutation({
    mutationFn: async (input): Promise<void> => {
      await apiRequest<{ received: boolean }>('POST', '/public/contact', {
        body: input,
        skipAuthRefresh: true,
      });
    },
    retry: false,
  });
}
