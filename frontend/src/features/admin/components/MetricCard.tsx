import type { ReactNode } from 'react';
import type { Metric } from '@/types';
import { isMetricError } from '../hooks/useAdminOverview';

export interface MetricCardProps<T> {
  title: string;
  metric: Metric<T>;
  className?: string;
  children: (value: T) => ReactNode;
}

/** One card of the overview. The server can fail to read one metric while the others work. */
export default function MetricCard<T>({
  title,
  metric,
  className = '',
  children,
}: MetricCardProps<T>): React.JSX.Element {
  return (
    <section
      aria-label={title}
      className={`flex flex-col gap-4 rounded-xl border border-border bg-card p-5 ${className}`}
    >
      <h2 className="text-sm font-semibold">{title}</h2>
      {isMetricError(metric) ? (
        <p role="alert" className="text-sm text-destructive">
          {metric.error}
        </p>
      ) : (
        children(metric)
      )}
    </section>
  );
}

export function Figure({
  label,
  value,
  warning = false,
}: {
  label: string;
  value: ReactNode;
  warning?: boolean;
}): React.JSX.Element {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={`font-heading text-2xl font-semibold tracking-tight ${warning ? 'text-destructive' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}
