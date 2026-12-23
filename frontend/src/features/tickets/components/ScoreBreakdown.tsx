import { Progress } from '@/components/ui/progress';
import { RUBRIC_CATEGORIES } from '@/config/rubric';
import { formatScore } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { EvaluationScores } from '@/types';

export interface ScoreBreakdownProps {
  scores: EvaluationScores;
  className?: string;
}

const CIRCLE = 'M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831';

export function ScoreBreakdown({ scores, className }: ScoreBreakdownProps): React.JSX.Element {
  const total = Math.min(Math.max(scores.total ?? 0, 0), 100);

  return (
    <section
      aria-label="Score breakdown"
      className={cn(
        'grid gap-6 rounded-xl border border-border p-5 sm:grid-cols-[1fr_auto] sm:items-center',
        className
      )}
    >
      <div className="flex flex-col gap-4">
        <h3 className="text-sm font-semibold">Score Breakdown</h3>
        {RUBRIC_CATEGORIES.map(({ key, label, weightPercent }) => {
          const score = scores[key] ?? 0;
          return (
            <div key={key} className="flex flex-col gap-1.5">
              <div className="flex justify-between gap-3 text-xs">
                <span className="font-medium">
                  {label} <span className="text-muted-foreground">({weightPercent}%)</span>
                </span>
                <span className="shrink-0 font-semibold">{formatScore(score)} / 100</span>
              </div>
              <Progress label={label} value={score} />
            </div>
          );
        })}
      </div>

      <div className="flex flex-col items-center gap-3 rounded-xl border border-border px-7 py-5">
        <span className="text-xs font-medium">Total Score</span>
        <div className="relative flex size-20 items-center justify-center">
          <svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
            <path d={CIRCLE} fill="none" strokeWidth="2.5" className="stroke-secondary" />
            <path
              d={CIRCLE}
              fill="none"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={`${total}, 100`}
              className="stroke-brand"
            />
          </svg>
          <span className="relative text-xl font-bold">{formatScore(scores.total)}</span>
        </div>
      </div>
    </section>
  );
}

export default ScoreBreakdown;
