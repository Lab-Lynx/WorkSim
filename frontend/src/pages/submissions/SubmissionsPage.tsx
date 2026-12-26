import { generatePath, Link } from 'react-router-dom';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import PageHeading from '@/components/common/PageHeading';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import SubmissionSummary from '@/features/submissions/components/SubmissionSummary';
import { latestByTicket } from '@/features/submissions/lib/latest-by-ticket';
import { useSubmissions } from '@/hooks/submissions/useSubmissions';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { friendlyMessage } from '@/lib/api/friendly-error';

export default function SubmissionsPage() {
  useDocumentTitle('Submissions');
  const submissions = useSubmissions();
  const items = latestByTicket(submissions.data ?? []);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeading description="Your last attempt for each ticket. Open one to read the feedback.">
        Submissions
      </PageHeading>

      {submissions.isLoading ? (
        <div role="status" aria-label="Loading submissions" className="grid gap-5 lg:grid-cols-2">
          <div className="h-36 animate-pulse rounded-2xl bg-muted" />
          <div className="h-36 animate-pulse rounded-2xl bg-muted" />
        </div>
      ) : submissions.isError ? (
        <ErrorState
          message={friendlyMessage(submissions.error, 'We could not load your submissions.')}
          onRetry={() => void submissions.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No submissions yet"
          description="Submit a pull request on your active ticket and it will show up here."
        >
          <Button asChild>
            <Link to={ROUTES.DASHBOARD}>Go to dashboard</Link>
          </Button>
        </EmptyState>
      ) : (
        <ul className="grid gap-5 lg:grid-cols-2">
          {items.map((submission) => (
            <li key={submission.id} className="flex">
              <Link
                to={generatePath(ROUTES.SUBMISSION_DETAILS, { ticketId: submission.ticket.id })}
                className="flex flex-1 rounded-2xl border border-border bg-card p-5 text-sm transition-colors outline-none hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring sm:p-6"
              >
                <SubmissionSummary submission={submission} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
