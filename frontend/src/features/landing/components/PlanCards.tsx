import { Link } from 'react-router-dom';
import { Check, GraduationCap, NotebookPen, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PAYMENT_NOTE, PLANS } from '@/content/plans';
import { cn } from '@/lib/utils';

const ICONS = { explorer: Plus, practitioner: NotebookPen, cohort: GraduationCap };

export default function PlanCards() {
  return (
    <div className="mx-auto max-w-6xl px-6">
      <ul className="grid gap-5 lg:grid-cols-3">
        {PLANS.map(({ id, name, text, price, period, action, features }) => {
          const Icon = ICONS[id];
          const isMain = id === 'practitioner';
          return (
            <li
              key={id}
              className={cn(
                'rounded-xl border border-border bg-card p-7 text-foreground',
                isMain &&
                  'dark border-transparent bg-[#0d0c0c] bg-[radial-gradient(90%_60%_at_80%_25%,#5a3520_0%,transparent_100%)]'
              )}
            >
              <span
                className={cn(
                  'flex size-8 items-center justify-center rounded-lg bg-muted',
                  isMain && 'bg-white text-black'
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <h3 className="mt-5 text-lg font-semibold">{name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              <p className="mt-6">
                <span className="text-3xl font-bold tracking-tight">{price}</span>{' '}
                <span className="text-sm text-muted-foreground">{period}</span>
              </p>
              <Button variant={isMain ? 'default' : 'secondary'} className="mt-5 w-full" asChild>
                <Link to={action.to}>{action.label}</Link>
              </Button>
              <p className="mt-7 border-t border-border pt-5 text-xs font-medium tracking-wide uppercase">
                Features
              </p>
              <ul className="mt-4 space-y-3 text-sm">
                {features.map((feature) => (
                  <li key={feature} className="flex gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {feature}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      <p className="mx-auto mt-8 max-w-2xl text-center text-sm text-muted-foreground">
        {PAYMENT_NOTE}
      </p>
    </div>
  );
}
