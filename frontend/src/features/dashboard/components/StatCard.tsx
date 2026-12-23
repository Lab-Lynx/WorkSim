import type { LucideIcon } from 'lucide-react';

export interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
}

export default function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: StatCardProps): React.JSX.Element {
  return (
    <article className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-4 sm:p-5 shadow-[0_1px_1px_rgb(0_0_0/0.02)]">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">{label}</h2>
        <span
          aria-hidden="true"
          className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground"
        >
          <Icon className="size-[15px]" />
        </span>
      </div>
      <p className="font-heading text-[26px] leading-[1.5] font-bold tracking-[-0.025em]">{value}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </article>
  );
}
