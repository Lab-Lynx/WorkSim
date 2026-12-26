import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StepperStep {
  id: string;
  label: string;
}

export interface StepperProps extends Omit<React.ComponentProps<'ol'>, 'children'> {
  /** The name of the list, for screen readers. */
  label: string;
  steps: readonly StepperStep[];
  /** The step the user is on. Steps before it are done. Use steps.length when all are done. */
  current: number;
}

export function Stepper({
  label,
  steps,
  current,
  className,
  ...props
}: StepperProps): React.JSX.Element {
  return (
    <ol aria-label={label} className={cn('flex flex-wrap gap-x-6 gap-y-3', className)} {...props}>
      {steps.map((step, index) => {
        const isDone = index < current;
        const isCurrent = index === current;
        return (
          <li
            key={step.id}
            aria-current={isCurrent ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2 text-sm',
              isCurrent ? 'font-medium text-foreground' : 'text-muted-foreground'
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'inline-flex size-6 shrink-0 items-center justify-center rounded-full border text-xs',
                isDone && 'border-transparent bg-brand-soft text-brand-strong dark:text-brand',
                isCurrent && 'border-transparent bg-primary text-primary-foreground',
                !isDone && !isCurrent && 'border-border'
              )}
            >
              {isDone ? <Check className="size-3.5" /> : index + 1}
            </span>
            {step.label}
            {isDone && <span className="sr-only">(done)</span>}
          </li>
        );
      })}
    </ol>
  );
}
