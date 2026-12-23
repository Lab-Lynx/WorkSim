import { Badge } from '@/components/ui/badge';
import StatusBadge from '@/components/common/StatusBadge';
import { MAX_SUBMISSION_ATTEMPTS } from '@/constants';
import { formatDateTime, formatScore } from '@/lib/format';
import type { SubmissionListItem } from '@/types';

/** The top part of a submission: what it is, its state and its score. */
export default function SubmissionSummary({
  submission,
}: {
  submission: SubmissionListItem;
}): React.JSX.Element {
  const { attempt, evaluation, ticket } = submission;
  // The first review never shows a score, even when the server sends one.
  const score = attempt === 2 ? (evaluation?.scores?.total ?? null) : null;

  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <span className="flex min-w-0 flex-col items-start gap-2">
        <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline">{ticket.category}</Badge>
          Attempt {attempt} of {MAX_SUBMISSION_ATTEMPTS}
        </span>
        <span className="font-semibold text-pretty">{ticket.title}</span>
        <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <StatusBadge domain="submission" status={submission.status} />
          {formatDateTime(submission.submittedAt)}
        </span>
      </span>
      {score !== null ? (
        <span className="flex items-baseline gap-1.5 text-xs text-muted-foreground">
          <span className="font-heading text-3xl text-foreground">{formatScore(score)}</span> out of
          100
        </span>
      ) : (
        attempt === 1 &&
        evaluation && <span className="text-xs text-muted-foreground">Feedback only</span>
      )}
    </span>
  );
}
