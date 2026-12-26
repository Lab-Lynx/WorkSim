import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AdminOverview } from '@/types';
import MetricCard from './MetricCard';

const axis = {
  tickLine: false,
  axisLine: false,
  fontSize: 11,
  stroke: 'var(--muted-foreground)',
} as const;
const shortDay = (date: string) => date.slice(5);

export default function SignupsChart({
  metric,
}: {
  metric: AdminOverview['dailySignups'];
}): React.JSX.Element {
  return (
    <MetricCard title="Signups per day" metric={metric} className="lg:col-span-2">
      {(days) => (
        <>
          <div aria-hidden="true" className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {/* The table below is for screen readers, so the chart must not take the keyboard. */}
              <BarChart
                data={days}
                accessibilityLayer={false}
                margin={{ left: -24, right: 0, top: 4, bottom: 0 }}
              >
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="date" tickFormatter={shortDay} minTickGap={24} {...axis} />
                <YAxis allowDecimals={false} {...axis} />
                <Tooltip
                  cursor={{ fill: 'var(--muted)' }}
                  contentStyle={{
                    background: 'var(--card)',
                    border: '1px solid var(--border)',
                    borderRadius: '0.5rem',
                    fontSize: '0.75rem',
                  }}
                  itemStyle={{ color: 'var(--foreground)' }}
                />
                <Bar
                  dataKey="count"
                  name="Signups"
                  fill="var(--chart-1)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table className="sr-only">
            <caption>Signups per day</caption>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Signups</th>
              </tr>
            </thead>
            <tbody>
              {days.map(({ date, count }) => (
                <tr key={date}>
                  <th scope="row">{date}</th>
                  <td>{count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </MetricCard>
  );
}
