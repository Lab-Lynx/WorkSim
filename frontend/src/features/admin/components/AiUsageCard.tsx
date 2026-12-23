import type { AdminOverview } from '@/types';
import AdminTable from './AdminTable';
import MetricCard from './MetricCard';

const number = new Intl.NumberFormat('en-US');

export default function AiUsageCard({
  metric,
}: {
  metric: AdminOverview['ai'];
}): React.JSX.Element {
  return (
    <MetricCard title="AI calls" metric={metric} className="lg:col-span-3">
      {({ byProviderDay }) =>
        byProviderDay.length === 0 ? (
          <p className="text-sm text-muted-foreground">No AI calls in these days.</p>
        ) : (
          <AdminTable
            caption="AI calls by day and provider"
            columns={['Day', 'Provider', 'Calls', 'Failures', 'Tokens in', 'Tokens out']}
          >
            {[...byProviderDay].reverse().map((row) => (
              <tr key={`${row.date}-${row.provider}`} className="tabular-nums">
                <td>{row.date}</td>
                <td className="capitalize">{row.provider}</td>
                <td>{number.format(row.calls)}</td>
                <td className={row.failures > 0 ? 'text-destructive' : undefined}>
                  {number.format(row.failures)}
                </td>
                <td>{number.format(row.inputTokens)}</td>
                <td>{number.format(row.outputTokens)}</td>
              </tr>
            ))}
          </AdminTable>
        )
      }
    </MetricCard>
  );
}
