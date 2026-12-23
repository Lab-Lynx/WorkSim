import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ProgressProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** What is counted, for screen readers. */
  label: string;
  value: number;
  max?: number;
  /** What a screen reader says in place of a percentage, for example "2 of 5 tasks". */
  valueText?: string;
}

export function Progress({
  label,
  value,
  max = 100,
  valueText,
  className,
  ...props
}: ProgressProps): React.JSX.Element {
  const safeValue = Number.isFinite(value) ? Math.min(Math.max(value, 0), max) : 0;
  const percent = max > 0 ? (safeValue / max) * 100 : 0;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={safeValue}
      aria-valuetext={valueText}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-secondary', className)}
      {...props}
    >
      <div
        className="h-full rounded-full bg-brand transition-[width] duration-500"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
