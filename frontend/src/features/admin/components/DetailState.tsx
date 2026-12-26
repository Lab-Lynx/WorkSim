import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import ErrorState from '@/components/common/ErrorState';
import type { ApiError } from '@/lib/api/errors';
import { friendlyMessage } from '@/lib/api/friendly-error';

/** Back link, loading and error for the page of one payment or one user. */
export default function DetailState<T>({
  query,
  backTo,
  backLabel,
  children,
}: {
  query: UseQueryResult<T, ApiError>;
  backTo: string;
  backLabel: string;
  children: (value: T) => ReactNode;
}): React.JSX.Element {
  return (
    <>
      <Link
        to={backTo}
        className="inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {backLabel}
      </Link>
      {query.data !== undefined ? (
        children(query.data)
      ) : query.isError ? (
        <ErrorState
          message={
            query.error.status === 404
              ? 'We did not find this page. The link may be wrong.'
              : friendlyMessage(query.error, 'We could not load this page.')
          }
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div role="status" aria-label="Loading" className="h-72 animate-pulse rounded-xl bg-muted" />
      )}
    </>
  );
}

export function DetailList({
  title,
  rows,
}: {
  title: string;
  rows: [label: string, value: ReactNode][];
}): React.JSX.Element {
  return (
    <section aria-label={title} className="rounded-xl border border-border bg-card p-5">
      <h2 className="mb-4 text-sm font-semibold">{title}</h2>
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[10rem_1fr]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words">{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
