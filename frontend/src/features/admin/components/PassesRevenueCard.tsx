import { formatAmount } from '@/lib/format';
import type { AdminOverview } from '@/types';
import MetricCard, { Figure } from './MetricCard';

export default function PassesRevenueCard({
  passes,
  revenue,
}: Pick<AdminOverview, 'passes' | 'revenue'>): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <MetricCard title="Revenue" metric={revenue} className="flex-1">
        {({ total, currency }) => (
          <dl>
            <Figure label="In these days" value={formatAmount(total, currency)} />
          </dl>
        )}
      </MetricCard>
      <MetricCard title="Passes now" metric={passes} className="flex-1">
        {({ active, endingIn7Days }) => (
          <dl className="grid grid-cols-2 gap-4">
            <Figure label="Active" value={active} />
            <Figure label="End in 7 days" value={endingIn7Days} />
          </dl>
        )}
      </MetricCard>
    </div>
  );
}
