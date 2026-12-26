import {
  useInfiniteQuery,
  type InfiniteData,
  type QueryKey,
  type UseInfiniteQueryResult,
} from '@tanstack/react-query';
import { apiRequest, type RequestOptions } from '@/lib/api/client';
import { shouldRetryQuery, type ApiError } from '@/lib/api/errors';
import type { CursorPage } from '@/types';

/** A list that the server sends in pages. `data` is all loaded rows in one array. */
export function useCursorPages<T>(
  queryKey: QueryKey,
  path: string,
  query: NonNullable<RequestOptions['query']> = {}
): UseInfiniteQueryResult<T[], ApiError> {
  return useInfiniteQuery<
    CursorPage<T>,
    ApiError,
    T[],
    QueryKey,
    string | undefined
  >({
    queryKey,
    queryFn: async ({ pageParam }) => {
      const response = await apiRequest<CursorPage<T>>('GET', path, {
        query: { ...query, cursor: pageParam },
      });
      return response.data;
    },
    initialPageParam: undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: (data: InfiniteData<CursorPage<T>, string | undefined>) =>
      data.pages.flatMap((page) => page.items),
    retry: shouldRetryQuery,
  });
}
