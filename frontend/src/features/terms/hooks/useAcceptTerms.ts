import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import type { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { useAuthStore } from '@/store/auth.store';
import type { User } from '@/types';

/** EP-59: accepts one version of the Terms and the Privacy Policy. */
export function useAcceptTerms(): UseMutationResult<User, ApiError, string> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (version): Promise<User> => {
      const response = await apiRequest<{ user: User }>('POST', '/users/me/accept-terms', {
        body: { version },
      });
      return response.data.user;
    },
    retry: false,
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.me, user);
      useAuthStore.getState().setUser(user);
    },
  });
}
