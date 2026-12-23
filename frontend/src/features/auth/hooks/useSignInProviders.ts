import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import type { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';

export type SignInProvider = 'google' | 'github';

/** The providers that have keys on the server. The page works without them, so there is no retry. */
export function useSignInProviders() {
  return useQuery<SignInProvider[], ApiError>({
    queryKey: queryKeys.signInProviders,
    queryFn: async () => {
      const response = await apiRequest<{ providers: SignInProvider[] }>('GET', '/auth/providers');
      return response.data.providers;
    },
    staleTime: Infinity,
    retry: false,
  });
}
