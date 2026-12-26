import type { CertificateEligibility } from '@/types';
import { Progress } from '@/components/ui/progress';
import ClaimCertificateDialog from './ClaimCertificateDialog';

export default function CertificateProgress({
  eligibility,
}: {
  eligibility: CertificateEligibility;
}): React.JSX.Element {
  const { eligible, tasksDone, tasksRequired, average, averageRequired, missing } = eligibility;
  const tasks = `${tasksDone} of ${tasksRequired}`;

  return (
    <section
      aria-label="Your progress"
      className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6 sm:p-8"
    >
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">Tasks done</p>
          <p className="font-heading text-4xl tracking-tight">{tasks}</p>
          <Progress
            label="Tasks done"
            value={tasksDone}
            max={tasksRequired}
            valueText={`${tasks} tasks`}
          />
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">Average score</p>
          <p className="font-heading text-4xl tracking-tight">{average}%</p>
          <p className="text-xs text-muted-foreground">You need {averageRequired}% or more.</p>
        </div>
      </div>
      {eligible ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-brand-soft p-5">
          <p className="text-sm font-medium">You did it. Your certificate is ready.</p>
          <ClaimCertificateDialog />
        </div>
      ) : (
        missing.length > 0 && (
          <div>
            <h2 className="mb-2 text-sm font-semibold">What is missing</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {missing.map((sentence) => (
                <li key={sentence}>{sentence}</li>
              ))}
            </ul>
          </div>
        )
      )}
    </section>
  );
}
