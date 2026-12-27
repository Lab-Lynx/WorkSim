import { useState } from 'react';
import ErrorState from '@/components/common/ErrorState';
import PageHeading from '@/components/common/PageHeading';
import AiUsageCard from '@/features/admin/components/AiUsageCard';
import EmailUsageCard from '@/features/admin/components/EmailUsageCard';
import FilterSelect from '@/features/admin/components/FilterSelect';
import FunnelCard from '@/features/admin/components/FunnelCard';
import PassesRevenueCard from '@/features/admin/components/PassesRevenueCard';
import SignupsChart from '@/features/admin/components/SignupsChart';
import SubmissionsHealthCard from '@/features/admin/components/SubmissionsHealthCard';
import UpdatedAgo from '@/features/admin/components/UpdatedAgo';
import { useAdminOverview } from '@/features/admin/hooks/useAdminOverview';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { friendlyMessage } from '@/lib/api/friendly-error';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DAYS = '30';
const ranges = ['7', DEFAULT_DAYS, '90'].map((days) => ({
  value: days,
  label: `Last ${days} days`,
}));

export default function AdminOverviewPage(): React.JSX.Element {
  useDocumentTitle('Admin overview');
  const [range, setRange] = useState<{ days: string; from?: string }>({ days: DEFAULT_DAYS });
  // Without `from` the server uses its own 30 days, so the numbers always go up to now.
  const overview = useAdminOverview({ from: range.from });

  const handleRange = (days: string) =>
    setRange({
      days,
      from:
        days === DEFAULT_DAYS
          ? undefined
          : new Date(Date.now() - Number(days) * DAY_MS).toISOString(),
    });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeading>Overview</PageHeading>
        <div className="flex flex-wrap items-center gap-4">
          {overview.data && <UpdatedAgo updatedAt={overview.dataUpdatedAt} />}
          <FilterSelect
            label="Date range"
            hideLabel
            value={range.days}
            options={ranges}
            onChange={handleRange}
          />
        </div>
      </div>
      {overview.isError && (
        <ErrorState
          message={friendlyMessage(overview.error, 'We could not load the overview.')}
          onRetry={() => void overview.refetch()}
        />
      )}
      {overview.isPending && (
        <div
          role="status"
          aria-label="Loading overview"
          className="h-96 animate-pulse rounded-xl bg-muted"
        />
      )}
      {overview.data && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <FunnelCard metric={overview.data.funnel} />
          <SignupsChart metric={overview.data.dailySignups} />
          <PassesRevenueCard passes={overview.data.passes} revenue={overview.data.revenue} />
          <SubmissionsHealthCard
            submissions={overview.data.submissions}
            failureRates={overview.data.failureRates}
          />
          <EmailUsageCard metric={overview.data.email} />
          <AiUsageCard metric={overview.data.ai} />
        </div>
      )}
    </>
  );
}
