import { useId } from 'react';
import { ChevronDown, CircleAlert, Info } from 'lucide-react';
import { ExternalLink } from '@/components/common/ExternalLink';
import ExplainerPopover from '@/features/explainers/components/ExplainerPopover';
import SubmissionSummary from '@/features/submissions/components/SubmissionSummary';
import EvaluationView from '@/features/tickets/components/EvaluationView';
import SubmissionStatusLine from '@/features/tickets/components/SubmissionStatusLine';
import type { SubmissionListItem } from '@/types';

const label = 'flex items-center gap-1 text-xs text-muted-foreground';

function ciText(ciPassed: boolean | null): string {
  if (ciPassed === null) return 'Pending';
  return ciPassed ? 'Passed' : 'Failed';
}

export default function SubmissionDetailsCard({
  submission,
  isOpen,
  onToggle,
}: {
  submission: SubmissionListItem;
  isOpen: boolean;
  onToggle: () => void;
}): React.JSX.Element {
  const contentId = useId();
  const { ticket, evaluation, baseBranch, status, failureReason } = submission;
  const isScoreHidden = submission.attempt === 1 && evaluation !== null;

  return (
    <article className="rounded-2xl border border-border bg-card">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={onToggle}
        className="flex w-full items-start gap-4 rounded-2xl p-5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-6"
      >
        <SubmissionSummary submission={submission} />
        <ChevronDown
          aria-hidden="true"
          className={`mt-1 size-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      <div id={contentId} hidden={!isOpen}>
        {isOpen && (
          <div className="flex flex-col gap-6 px-5 pb-5 text-sm sm:px-6 sm:pb-6">
            <div className="grid gap-5 rounded-xl border border-border p-4 md:grid-cols-2">
              <dl className="flex min-w-0 flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <dt className={label}>
                    Pull request <ExplainerPopover topic="pull-request" />
                  </dt>
                  <dd className="break-all">
                    <ExternalLink href={submission.prUrl}>
                      #{submission.prNumber}
                      {ticket.branchName && ` · ${ticket.branchName}`}
                      {baseBranch && ` → ${baseBranch}`}
                    </ExternalLink>
                  </dd>
                </div>
                <div className="flex flex-col items-start gap-1">
                  <dt className={label}>
                    Commit <ExplainerPopover topic="commit" />
                  </dt>
                  <dd className="rounded-md bg-muted px-2 py-1 font-mono text-xs">
                    {submission.headSha.slice(0, 7)}
                  </dd>
                </div>
                <div className="flex flex-col gap-1">
                  <dt className={label}>
                    CI <ExplainerPopover topic="ci" />
                  </dt>
                  <dd className="flex flex-wrap items-center gap-3">
                    <span
                      className={`font-medium ${submission.ciPassed === false ? 'text-destructive' : ''}`}
                    >
                      {ciText(submission.ciPassed)}
                    </span>
                    {submission.ciRunUrl && (
                      <ExternalLink href={submission.ciRunUrl}>View run</ExternalLink>
                    )}
                  </dd>
                </div>
              </dl>
              {isScoreHidden && (
                <div className="self-start rounded-lg bg-muted p-4">
                  <p className="mb-1 flex items-center gap-2 font-medium">
                    <Info className="size-4" aria-hidden="true" />
                    Scores hidden
                  </p>
                  <p className="leading-relaxed text-muted-foreground">
                    The first review gives feedback only. Your second submission gets the final
                    score.
                  </p>
                </div>
              )}
            </div>

            {failureReason && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-destructive"
              >
                <p className="mb-1 flex items-center gap-2 font-medium">
                  <CircleAlert className="size-4" aria-hidden="true" />
                  Failure reason
                </p>
                {failureReason}
              </div>
            )}

            {evaluation ? (
              <EvaluationView evaluation={evaluation} attempt={submission.attempt} />
            ) : status === 'failed' ? (
              <p className="text-muted-foreground">There is no feedback for this attempt.</p>
            ) : (
              <SubmissionStatusLine status={status} />
            )}
          </div>
        )}
      </div>
    </article>
  );
}
