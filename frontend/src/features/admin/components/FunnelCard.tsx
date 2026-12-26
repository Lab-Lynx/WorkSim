import { formatPercent } from '@/lib/format';
import type { AdminOverview, FunnelStage } from '@/types';
import MetricCard from './MetricCard';

const stages: { key: FunnelStage; label: string }[] = [
  { key: 'registered', label: 'Registered' },
  { key: 'verified', label: 'Verified email' },
  { key: 'githubConnected', label: 'Connected GitHub' },
  { key: 'repoCreated', label: 'Created repository' },
  { key: 'firstTicket', label: 'First ticket' },
  { key: 'firstScore', label: 'First score' },
  { key: 'paid', label: 'Paid' },
  { key: 'certified', label: 'Certified' },
];

export default function FunnelCard({
  metric,
}: {
  metric: AdminOverview['funnel'];
}): React.JSX.Element {
  return (
    <MetricCard title="Funnel" metric={metric} className="lg:col-span-3">
      {(funnel) => (
        <ol className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4 xl:grid-cols-8">
          {stages.map(({ key, label }) => (
            <li key={key} className="flex flex-col gap-0.5">
              <span className="font-heading text-2xl font-semibold tracking-tight">
                {funnel[key]}
              </span>
              <span className="text-xs text-muted-foreground">{label}</span>
              {key !== 'registered' && (
                <span className="text-xs text-muted-foreground">
                  {formatPercent(Math.min(1, funnel.conversion[key]))} of the step before
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </MetricCard>
  );
}
