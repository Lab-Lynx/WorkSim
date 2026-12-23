import type { AdminOverview } from '@/types';
import MetricCard, { Figure } from './MetricCard';

export default function EmailUsageCard({
  metric,
}: {
  metric: AdminOverview['email'];
}): React.JSX.Element {
  return (
    <MetricCard title="Email today" metric={metric}>
      {({ sentToday, failedToday, softLimit }) => {
        const isNearLimit = sentToday >= softLimit;
        return (
          <>
            <dl className="grid grid-cols-2 gap-4">
              <Figure label={`Sent, warning at ${softLimit}`} value={sentToday} warning={isNearLimit} />
              <Figure label="Failed" value={failedToday} warning={failedToday > 0} />
            </dl>
            {isNearLimit && (
              <p role="status" className="text-sm text-destructive">
                We are close to the email limit for today.
              </p>
            )}
          </>
        );
      }}
    </MetricCard>
  );
}
