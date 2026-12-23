import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { ADMIN_OVERVIEW_REFRESH_MS } from '@/config/app.config';
import { apiRequest } from '@/lib/api/client';
import { shouldRetryQuery, type ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { AdminOverview, Metric, MetricError } from '@/types';

export interface OverviewRange {
  /** Dates like 2026-11-01. The server uses the last 30 days when they are empty. */
  from?: string;
  to?: string;
}

/** One metric can fail while the others work. Use this for each card. */
export const isMetricError = <T>(metric: Metric<T>): metric is MetricError =>
  typeof metric === 'object' && metric !== null && 'error' in metric;

/** EP-40. Refreshes every 30 seconds, and stops while the tab is hidden. */
export function useAdminOverview(
  range: OverviewRange = {}
): UseQueryResult<AdminOverview, ApiError> {
  return useQuery<AdminOverview, ApiError>({
    queryKey: queryKeys.admin.overview(range),
    queryFn: async () => {
      const response = await apiRequest<AdminOverview>('GET', '/admin/overview', {
        query: { from: range.from, to: range.to },
      });
      return response.data;
    },
    refetchInterval: ADMIN_OVERVIEW_REFRESH_MS,
    refetchIntervalInBackground: false,
    placeholderData: keepPreviousData,
    retry: shouldRetryQuery,
  });
}
