import { formatPercent } from '@/lib/format';
import type { AdminOverview } from '@/types';
import MetricCard, { Figure } from './MetricCard';

const statusLabels: Record<string, string> = {
  awaiting_ci: 'Waiting for tests',
  evaluating: 'Evaluating',
  completed: 'Completed',
  failed: 'Failed',
};

export default function SubmissionsHealthCard({
  submissions,
  failureRates,
}: Pick<AdminOverview, 'submissions' | 'failureRates'>): React.JSX.Element {
  return (
    <>
      <MetricCard title="Submissions" metric={submissions}>
        {({ byStatus, processingOver15Min }) => (
          <dl className="grid grid-cols-2 gap-4">
            {Object.entries(byStatus).map(([status, count]) => (
              <Figure key={status} label={statusLabels[status] ?? status} value={count} />
            ))}
            <Figure
              label="Processing over 15 minutes"
              value={processingOver15Min}
              warning={processingOver15Min > 0}
            />
          </dl>
        )}
      </MetricCard>
      <MetricCard title="Failure rates" metric={failureRates}>
        {({ evaluation, ci, paymentVerification }) => (
          <dl className="grid grid-cols-2 gap-4">
            <Figure label="AI review" value={formatPercent(evaluation)} />
            <Figure label="Tests (CI)" value={formatPercent(ci)} />
            <Figure label="Payment check" value={formatPercent(paymentVerification)} />
          </dl>
        )}
      </MetricCard>
    </>
  );
}
