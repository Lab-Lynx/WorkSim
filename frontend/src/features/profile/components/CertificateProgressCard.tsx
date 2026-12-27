import { Award } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ROUTES } from '@/constants';
import { useCertificateEligibility } from '@/features/certificates/hooks/useCertificateEligibility';
import { formatScore } from '@/lib/format';

/** It is only a shortcut, so it stays away when the numbers do not load. */
export default function CertificateProgressCard(): React.JSX.Element | null {
  const { data } = useCertificateEligibility();
  if (!data) return null;

  const { tasksDone, tasksRequired, average, eligible, certificate } = data;
  const tasks = `${tasksDone} of ${tasksRequired} tasks done`;
  const action = certificate ? 'See certificate' : eligible ? 'Claim certificate' : 'See progress';

  return (
    <section
      aria-label="Certificate"
      className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-xl border border-border bg-card p-5"
    >
      <Award className="size-5 shrink-0 text-brand" aria-hidden="true" />
      <div className="flex min-w-48 flex-1 flex-col gap-2">
        <p className="text-sm font-medium">
          {tasks} <span className="text-muted-foreground">· Average {formatScore(Number(average))}%</span>
        </p>
        <Progress
          label="Tasks for the certificate"
          value={tasksDone}
          max={tasksRequired}
          valueText={tasks}
        />
      </div>
      <Button asChild size="sm" variant={eligible && !certificate ? 'default' : 'outline'}>
        <Link to={ROUTES.CERTIFICATE}>{action}</Link>
      </Button>
    </section>
  );
}
