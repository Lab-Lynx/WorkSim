import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { X } from 'lucide-react';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import PageHeading from '@/components/common/PageHeading';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import SubmissionDetailsCard from '@/features/submissions/components/SubmissionDetailsCard';
import { useSubmissions } from '@/hooks/submissions/useSubmissions';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { friendlyMessage } from '@/lib/api/friendly-error';

/** All attempts of one ticket, the last one first and open. */
export default function SubmissionDetailsPage(): React.JSX.Element {
  useDocumentTitle('Submission details');
  const { ticketId } = useParams<{ ticketId: string }>();
  const submissions = useSubmissions();
  const [toggled, setToggled] = useState<{ id: string | null } | null>(null);
  const attempts = (submissions.data ?? [])
    .filter((item) => item.ticket.id === ticketId)
    .sort((a, b) => b.attempt - a.attempt);
  const openId = toggled ? toggled.id : attempts[0]?.id;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <PageHeading description={attempts[0]?.ticket.title}>Submission details</PageHeading>
        <Button asChild variant="outline" size="icon">
          <Link to={ROUTES.SUBMISSIONS} aria-label="Back to all submissions">
            <X aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {submissions.isLoading ? (
        <div
          role="status"
          aria-label="Loading submission"
          className="h-64 animate-pulse rounded-2xl bg-muted"
        />
      ) : submissions.isError ? (
        <ErrorState
          message={friendlyMessage(submissions.error, 'We could not load this submission.')}
          onRetry={() => void submissions.refetch()}
        />
      ) : attempts.length === 0 ? (
        <EmptyState
          title="Submission not found"
          description="This ticket has no submissions, or it is not yours."
        >
          <Button asChild>
            <Link to={ROUTES.SUBMISSIONS}>See all submissions</Link>
          </Button>
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-col gap-5">
            {attempts.map((submission) => (
              <SubmissionDetailsCard
                key={submission.id}
                submission={submission}
                isOpen={submission.id === openId}
                onToggle={() =>
                  setToggled({ id: submission.id === openId ? null : submission.id })
                }
              />
            ))}
          </div>
          <Link
            to={`/tickets/${ticketId}?tab=submissions`}
            className="w-fit text-sm font-medium underline underline-offset-4"
          >
            Open the ticket and see the diff
          </Link>
        </>
      )}
    </div>
  );
}
