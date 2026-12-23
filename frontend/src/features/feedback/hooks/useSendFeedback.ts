import { useMutation, type UseMutationResult } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import type { ApiError } from '@/lib/api/errors';
import type { FeedbackInput } from '@/schemas/feedback.schemas';

/** EP-55 */
export function useSendFeedback(): UseMutationResult<void, ApiError, FeedbackInput> {
  return useMutation({
    mutationFn: async (input): Promise<void> => {
      await apiRequest<{ received: boolean }>('POST', '/feedback', { body: input });
    },
    retry: false,
  });
}
