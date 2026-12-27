import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export type ScoreTrendPoint = {
  ticket: string;
  score: number;
  date?: string;
};

/** A small square marker, so a single score still shows as a point. */
function SquareDot({ cx, cy }: { cx?: number; cy?: number }) {
  if (cx == null || cy == null) return null;
  return <rect x={cx - 4} y={cy - 4} width={8} height={8} fill="var(--brand)" />;
}

export function ScoreTrendChart({ data }: { data: ScoreTrendPoint[] }) {
  // The x-axis is the order of scored tickets, not their database id.
  const points = data.map((point, index) => ({ ...point, attempt: index + 1 }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ left: 0, right: 12, top: 12, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="attempt"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            fontSize={12}
            stroke="var(--muted-foreground)"
          />
          <YAxis
            domain={[0, 100]}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            fontSize={12}
            width={40}
            stroke="var(--muted-foreground)"
          />
          <Tooltip
            contentStyle={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              borderRadius: '0.5rem',
              fontSize: '0.75rem',
            }}
            formatter={(value) => [`${value} / 100`, 'Score']}
            labelFormatter={(label) => `Ticket ${label}`}
          />
          <Line
            dataKey="score"
            type="linear"
            stroke="var(--brand)"
            strokeWidth={2}
            dot={<SquareDot />}
            activeDot={<SquareDot />}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
