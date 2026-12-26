import { CircleCheck, Loader } from 'lucide-react';
import type { SubmissionStatus } from '@/types';

/** Only what the server knows. There is no percent and no guess about the time. */
const LINES: Partial<Record<SubmissionStatus, { title: string; detail: string }>> = {
  awaiting_ci: {
    title: 'Tests are running',
    detail: 'GitHub Actions runs your tests now.',
  },
  evaluating: {
    title: 'Waiting for review',
    detail: 'The tests are finished. The AI reviewer reads your code.',
  },
  completed: { title: 'Review ready', detail: 'Read the feedback below.' },
};

export default function SubmissionStatusLine({
  status,
}: {
  status: SubmissionStatus;
}): React.JSX.Element | null {
  const line = LINES[status];
  if (!line) return null;
  const isDone = status === 'completed';
  const Icon = isDone ? CircleCheck : Loader;

  return (
    <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground">
      <Icon
        aria-hidden="true"
        className={`mt-0.5 size-4 shrink-0 text-brand ${isDone ? '' : 'motion-safe:animate-spin'}`}
      />
      <span>
        <span className="font-medium text-foreground">{line.title}.</span> {line.detail}
      </span>
    </p>
  );
}
