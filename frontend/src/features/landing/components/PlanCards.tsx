import { Link } from 'react-router-dom';
import { Check, GraduationCap, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PAYMENT_NOTE, PLANS } from '@/content/plans';
import { cn } from '@/lib/utils';

function TicketIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <line x1="8" y1="10" x2="16" y2="10" />
      <line x1="8" y1="14" x2="14" y2="14" />
    </svg>
  );
}

const ICONS = { explorer: Plus, practitioner: TicketIcon, cohort: GraduationCap };

export default function PlanCards() {
  return (
    <div className="mx-auto max-w-[1248px] px-6">
      <ul className="grid grid-cols-1 justify-items-center gap-6 lg:grid-cols-3 xl:grid-cols-[repeat(3,384px)] xl:justify-center">
        {PLANS.map(({ id, name, text, price, period, action, features }) => {
          const Icon = ICONS[id];
          const isMain = id === 'practitioner';
          return (
            <li
              key={id}
              className={cn(
                'relative flex w-full max-w-[340px] flex-col overflow-hidden rounded-[11px] border border-[#e7e7e5] bg-white p-6 text-[#141415] sm:max-w-[384px] sm:p-7 lg:h-[501px] xl:w-[384px] xl:p-[29px] dark:border-border dark:bg-card dark:text-foreground',
                isMain && 'dark border-[#262626] bg-[#0a0a0a] text-white'
              )}
            >
              {isMain && (
                <img
                  src="/effect.png"
                  alt=""
                  aria-hidden
                  className="pointer-events-none absolute inset-0 size-full object-cover select-none"
                />
              )}
              <div className="relative z-10 flex h-full flex-col">
                <div className="flex items-start justify-between gap-4">
                  <span
                    className={cn(
                      'flex size-8 items-center justify-center rounded-lg bg-[#f5f5f3] text-[#141415] dark:bg-muted dark:text-foreground',
                      isMain && 'bg-white text-[#111111]'
                    )}
                  >
                    <Icon className="size-4 stroke-[1.8]" aria-hidden />
                  </span>
                  {isMain && (
                    <span className="rounded-full border border-white/[0.06] bg-white/[0.06] px-3 py-1 text-[10px] font-medium tracking-[0.08em] text-[#d4d4d4] uppercase">
                      Popular
                    </span>
                  )}
                </div>
                <h3 className="mt-5 text-lg font-semibold tracking-tight">{name}</h3>
                <p
                  className={cn(
                    'mt-1 text-[13px] leading-relaxed text-[#717176] dark:text-muted-foreground',
                    isMain && 'text-white/60'
                  )}
                >
                  {text}
                </p>
                <p className="mt-6 flex items-baseline gap-1.5">
                  <span className="text-[1.875rem] leading-none font-bold tracking-[-0.025em]">
                    {price}
                  </span>
                  {period && (
                    <span
                      className={cn(
                        'text-[13px] text-[#717176] dark:text-muted-foreground',
                        isMain && 'text-white/55'
                      )}
                    >
                      {period}
                    </span>
                  )}
                </p>
                <Button
                  variant={isMain ? 'default' : 'secondary'}
                  className={cn(
                    'mt-5 h-9 w-full rounded-full text-[13px] font-medium shadow-none xl:h-8',
                    isMain
                      ? 'bg-white text-[#0a0a0a] hover:bg-white/90'
                      : 'bg-[#f2f1ed] text-[#141415] hover:bg-[#e8e6e0] dark:bg-secondary dark:text-foreground dark:hover:bg-secondary/80'
                  )}
                  asChild
                >
                  <Link to={action.to}>{action.label}</Link>
                </Button>
                <p
                  className={cn(
                    'mt-6 border-t border-[#ededeb] pt-6 text-[11px] font-semibold tracking-[0.08em] text-[#141415] uppercase dark:border-border dark:text-foreground',
                    isMain && 'border-[#262626] text-[#d4d4d4]'
                  )}
                >
                  Features
                </p>
                <ul
                  className={cn(
                    'mt-3.5 space-y-2.5 text-[13px] leading-snug text-[#52525b] dark:text-muted-foreground',
                    isMain && 'text-[#d4d4d4]'
                  )}
                >
                  {features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check
                        className={cn(
                          'mt-0.5 size-3.5 shrink-0 stroke-[2] text-[#18181b] dark:text-foreground/80',
                          isMain && 'text-white/90'
                        )}
                        aria-hidden
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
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
