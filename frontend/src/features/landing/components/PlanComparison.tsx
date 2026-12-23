import { Check, Minus } from 'lucide-react';
import { PLAN_COMPARISON, PLANS } from '@/content/plans';
import { cn } from '@/lib/utils';
import SectionHeading from './SectionHeading';

function Value({ value }: { value: string | boolean }) {
  if (typeof value === 'string') return value;
  const Icon = value ? Check : Minus;
  return (
    <span
      className={cn(
        'inline-flex size-6 items-center justify-center rounded-full',
        value ? 'bg-brand-soft text-brand-strong dark:text-brand' : 'text-muted-foreground'
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">{value ? 'Yes' : 'No'}</span>
    </span>
  );
}

export default function PlanComparison() {
  return (
    <section aria-labelledby="compare-heading" className="py-24">
      <div className="px-6">
        <SectionHeading id="compare-heading" eyebrow="Compare plans" title="Everything, side by side" />
      </div>
      {/* The table is wider than a phone. It scrolls alone, and the keyboard can reach it. */}
      <div
        role="region"
        aria-label="Plan comparison table"
        tabIndex={0}
        className="relative mx-auto mt-10 max-w-5xl overflow-x-auto px-6"
      >
        <table className="w-full min-w-2xl border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th scope="col" className="w-2/5">
                <span className="sr-only">Feature</span>
              </th>
              {PLANS.map(({ id, name }) => (
                <th
                  key={id}
                  scope="col"
                  className={cn(
                    'px-3 py-6 font-semibold',
                    id === 'practitioner' && 'rounded-t-lg border border-b-0 border-border bg-card'
                  )}
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PLAN_COMPARISON.map(({ label, values }, row) => {
              const isLast = row === PLAN_COMPARISON.length - 1;
              return (
                <tr key={label} className={cn(isLast && 'font-semibold')}>
                  <th
                    scope="row"
                    className={cn(
                      'py-4 pl-3 text-left font-medium',
                      isLast ? 'font-semibold' : 'border-b border-border'
                    )}
                  >
                    {label}
                  </th>
                  {values.map((value, column) => (
                    <td
                      key={PLANS[column]?.id}
                      className={cn(
                        'px-3 py-4 text-center',
                        !isLast && 'border-b border-border',
                        column === 1 && 'border-x border-border bg-card',
                        column === 1 && isLast && 'rounded-b-lg border-b'
                      )}
                    >
                      <Value value={value} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
