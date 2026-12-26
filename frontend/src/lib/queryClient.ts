import { QueryClient, QueryCache, MutationCache } from '@tanstack/react-query';
import { handleGlobalApiError, shouldRetryQuery } from '@/lib/api/errors';

export { handleGlobalApiError, shouldRetryQuery };

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => handleGlobalApiError(error, queryClient),
  }),
  mutationCache: new MutationCache({
    onError: (error) => handleGlobalApiError(error, queryClient),
  }),
  defaultOptions: {
    queries: {
      retry: shouldRetryQuery,
      refetchOnWindowFocus: true,
      staleTime: 1000 * 60 * 5,
    },
    mutations: {
      retry: false,
    },
  },
});
