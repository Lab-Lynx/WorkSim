import type { ReactNode } from 'react';
import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import SubmitButton from '@/components/common/SubmitButton';
import type { ApiError } from '@/lib/api/errors';
import { friendlyMessage } from '@/lib/api/friendly-error';

export interface CursorListProps<T> {
  query: UseInfiniteQueryResult<T[], ApiError>;
  /** What the rows are, for example "payments". */
  name: string;
  emptyTitle: string;
  children: (rows: T[]) => ReactNode;
}

/** Loading, error, empty and "Load more" for every admin list. */
export default function CursorList<T>({
  query,
  name,
  emptyTitle,
  children,
}: CursorListProps<T>): React.JSX.Element {
  if (query.isPending) {
    return (
      <div
        role="status"
        aria-label={`Loading ${name}`}
        className="h-48 animate-pulse rounded-xl bg-muted"
      />
    );
  }

  const error = query.error && (
    <ErrorState
      message={friendlyMessage(query.error, `We could not load the ${name}.`)}
      onRetry={() => void (query.data ? query.fetchNextPage() : query.refetch())}
    />
  );
  if (!query.data) return <>{error}</>;
  if (query.data.length === 0) return <EmptyState title={emptyTitle} />;

  return (
    <div className="flex flex-col gap-4">
      {children(query.data)}
      {error}
      {query.hasNextPage && !query.error && (
        <SubmitButton
          type="button"
          variant="outline"
          className="self-center"
          isPending={query.isFetchingNextPage}
          pendingLabel="Loading…"
          onClick={() => void query.fetchNextPage()}
        >
          Load more
        </SubmitButton>
      )}
    </div>
  );
}
