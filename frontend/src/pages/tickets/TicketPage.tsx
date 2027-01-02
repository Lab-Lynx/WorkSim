import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTicket } from '@/hooks/tickets/useTicket';
import { useStartTicket } from '@/hooks/tickets/useStartTicket';
import { useAbandonTicket } from '@/hooks/tickets/useAbandonTicket';
import { useAssignTicket } from '@/hooks/tickets/useAssignTicket';
import { useSubmitWork } from '@/hooks/submissions/useSubmitWork';
import { useRetrySubmission } from '@/hooks/submissions/useRetrySubmission';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useToast } from '@/hooks/useToast';
import { getTicketPhase, type TicketPrimaryAction, type TicketTab } from '@/lib/ticket-phase';
import { mapApiError, type UiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { TICKET_DONE_SYNC_INTERVAL_MS, TICKET_DONE_SYNC_MAX_ATTEMPTS } from '@/config/app.config';
import type { TicketWithSubmissions } from '@/types';
import { Compass } from 'lucide-react';
import { friendlyMessage } from '@/lib/api/friendly-error';
import ErrorPage from '@/components/common/ErrorPage';
import ErrorState from '@/components/common/ErrorState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import TicketHeader from '@/features/tickets/components/TicketHeader';
import TicketActionBar from '@/features/tickets/components/TicketActionBar';
import TicketDetails from '@/features/tickets/components/TicketDetails';
import BranchInstructions from '@/features/tickets/components/BranchInstructions';
import MentorCard from '@/features/tickets/components/MentorCard';
import SubmissionsPanel from '@/features/tickets/components/SubmissionsPanel';

const tabs: TicketTab[] = ['ticket', 'mentor', 'submissions'];

export default function TicketPage(): React.JSX.Element {
  const { ticketId } = useParams<{ ticketId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const ticketQuery = useTicket(ticketId);
  const data = ticketQuery.data;
  const ticket = data?.ticket;
  const submissions = data?.submissions ?? [];
  const phase = ticket ? getTicketPhase(ticket, submissions) : null;
  const resolvedTicketId = ticket?.id ?? ticketId ?? '';
  const start = useStartTicket(resolvedTicketId);
  const abandon = useAbandonTicket(resolvedTicketId);
  const assign = useAssignTicket();
  const submitWork = useSubmitWork(resolvedTicketId);
  const retry = useRetrySubmission(resolvedTicketId, phase?.retryAttempt ?? 1);
  const [pendingAction, setPendingAction] = useState<TicketPrimaryAction | null>(null);
  const [actionError, setActionError] = useState<UiError | null>(null);
  const [isResubmitOpen, setIsResubmitOpen] = useState(false);
  const [resubmitError, setResubmitError] = useState<string | null>(null);
  const [isAbandonOpen, setIsAbandonOpen] = useState(false);
  const [abandonError, setAbandonError] = useState<string | null>(null);
  const syncStarted = useRef(false);
  const completionInvalidated = useRef(false);

  useDocumentTitle(ticket?.title ?? 'Ticket');

  const latestSubmission = [...submissions].sort((first, second) => second.attempt - first.attempt)[0];
  useEffect(() => {
    if (ticket?.status === 'done' && !completionInvalidated.current) {
      completionInvalidated.current = true;
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentTicket });
      void queryClient.invalidateQueries({ queryKey: queryKeys.profile });
    }
  }, [queryClient, ticket?.id, ticket?.status]);

  useEffect(() => {
    if (
      !ticketId ||
      ticket?.status !== 'resubmitted' ||
      latestSubmission?.attempt !== 2 ||
      latestSubmission.status !== 'completed' ||
      syncStarted.current
    ) {
      return;
    }

    syncStarted.current = true;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const syncTicketDone = async () => {
      for (let attempt = 0; attempt < TICKET_DONE_SYNC_MAX_ATTEMPTS && !cancelled; attempt += 1) {
        await new Promise<void>((resolve) => {
          timer = setTimeout(resolve, TICKET_DONE_SYNC_INTERVAL_MS);
        });
        if (cancelled) break;
        await queryClient.refetchQueries({ queryKey: queryKeys.ticket(ticketId) });
        const refreshed = queryClient.getQueryData<TicketWithSubmissions>(queryKeys.ticket(ticketId));
        if (refreshed?.ticket.status === 'done') break;
      }
      syncStarted.current = false;
    };

    void syncTicketDone();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      syncStarted.current = false;
    };
  }, [latestSubmission?.attempt, latestSubmission?.status, queryClient, ticket?.status, ticketId]);

  const requestedTab = searchParams.get('tab');
  const activeTab: TicketTab = tabs.includes(requestedTab as TicketTab)
    ? (requestedTab as TicketTab)
    : phase?.defaultTab ?? 'ticket';

  const setTab = (nextTab: TicketTab) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', nextTab);
    setSearchParams(nextParams, { replace: true });
  };

  const handleAction = async (action: TicketPrimaryAction) => {
    setActionError(null);
    if (action === 'resubmit') {
      setResubmitError(null);
      setIsResubmitOpen(true);
      return;
    }

    setPendingAction(action);
    try {
      if (action === 'start') {
        await start.mutateAsync();
        toast.success('Ticket started');
      } else if (action === 'submit') {
        await submitWork.mutateAsync();
        setTab('submissions');
      } else if (action === 'retry' && phase?.retryAttempt !== null && phase?.retryAttempt !== undefined) {
        await retry.mutateAsync();
      } else if (action === 'get_next') {
        const nextTicket = await assign.mutateAsync();
        navigate(`/tickets/${nextTicket.id}`);
      }
    } catch (error: unknown) {
      setActionError(mapApiError(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleConfirmResubmit = async () => {
    setResubmitError(null);
    try {
      await submitWork.mutateAsync();
      setIsResubmitOpen(false);
      setTab('submissions');
    } catch (error: unknown) {
      const mappedError = mapApiError(error);
      if (mappedError.status === 409) {
        setIsResubmitOpen(false);
        void ticketQuery.refetch();
      } else {
        setResubmitError(mappedError.message);
      }
    }
  };

  const handleConfirmAbandon = async () => {
    setAbandonError(null);
    try {
      const result = await abandon.mutateAsync();
      setIsAbandonOpen(false);
      if (result.newTicket) {
        toast.success("Ticket abandoned. Here's your new ticket.");
        navigate(`/tickets/${result.newTicket.id}`, { replace: true });
      } else {
        toast.success("Ticket abandoned. We couldn't issue a new one right now. Try again from the dashboard.");
        navigate('/dashboard');
      }
    } catch (error: unknown) {
      const mappedError = mapApiError(error);
      if (mappedError.status === 409) {
        setIsAbandonOpen(false);
        void ticketQuery.refetch();
      } else {
        setAbandonError(mappedError.message);
      }
    }
  };

  const handleSettled = () => {
    if (ticketId) void queryClient.invalidateQueries({ queryKey: queryKeys.ticket(ticketId) });
  };

  if (ticketQuery.isPending) {
    return (
      <div role="status" aria-label="Loading ticket" className="space-y-4 py-8">
        <div className="h-8 w-2/3 animate-pulse bg-muted" />
        <div className="h-5 w-full animate-pulse bg-muted" />
      </div>
    );
  }

  if (ticketQuery.isError) {
    const mappedError = mapApiError(ticketQuery.error);
    if (mappedError.isNotFound || mappedError.status === 400) {
      return (
        <ErrorPage
          embedded
          icon={Compass}
          code="404"
          title="Ticket not found"
          description="This ticket is unavailable."
          actions={
            <Button asChild>
              <Link to="/dashboard">Go to dashboard</Link>
            </Button>
          }
        />
      );
    }
    return (
      <ErrorState
        message={friendlyMessage(ticketQuery.error, 'We could not load this ticket.')}
        onRetry={() => void ticketQuery.refetch()}
      />
    );
  }

  if (!ticket || !phase) {
    return (
      <ErrorPage
        embedded
        icon={Compass}
        code="404"
        title="Ticket not found"
        description="This ticket is unavailable."
        actions={
          <Button asChild>
            <Link to="/dashboard">Go to dashboard</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6">
      <TicketHeader ticket={ticket} phase={phase} />

      {ticket.status === 'abandoned' && (
        <div role="status" className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
          This ticket was abandoned.
        </div>
      )}

      <div role="tablist" aria-label="Ticket workspace" className="flex gap-6">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setTab(tab)}
            className={`rounded-t-sm border-b-2 pt-1 pb-2 text-sm capitalize transition-colors ${
              activeTab === tab
                ? 'border-foreground font-medium text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'ticket' && (
        <div className="grid flex-1 grid-cols-1 items-start gap-6 lg:grid-cols-5">
          <div className="flex flex-col min-w-0 gap-6 rounded-2xl border border-border bg-card p-5 sm:p-6 lg:col-span-3">
            <TicketDetails ticket={ticket} />
            {ticket.repo?.fullName && ticket.branchName && (
              <BranchInstructions repoFullName={ticket.repo.fullName} branchName={ticket.branchName} />
            )}
            {phase.canAbandon && (
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-8">
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setIsAbandonOpen(true)}
                >
                  Abandon ticket
                </Button>
                <p className="text-xs text-muted-foreground">
                  Gives up this ticket and issues a new one. Your work so far stays on record.
                </p>
              </div>
            )}
          </div>
          <MentorCard
            ticketId={ticket.id}
            mentor={phase.mentor}
            className="lg:sticky lg:top-20 lg:col-span-2 lg:max-h-[calc(100svh-20rem)]"
          />
        </div>
      )}
      {activeTab === 'mentor' && <MentorCard ticketId={ticket.id} mentor={phase.mentor} />}
      {activeTab === 'submissions' && (
          <SubmissionsPanel
            ticketId={ticket.id}
            submissions={submissions}
            onSettled={handleSettled}
          />
      )}

      {/* The bleed must match AppLayout's main padding (px-4 md:px-9), or the bar overflows the page. */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t border-border bg-background/95 px-4 py-4 backdrop-blur md:-mx-9 md:px-9">
        <TicketActionBar
          phase={phase}
          hasAccess={true}
          pendingAction={pendingAction}
          error={actionError}
          onAction={(action) => void handleAction(action)}
        />
      </div>

      <ConfirmDialog
        open={isResubmitOpen}
        onOpenChange={(open) => {
          setIsResubmitOpen(open);
          if (!open) setResubmitError(null);
        }}
        title="Resubmit for final score?"
        description="Your next submission is scored and final. You won't be able to revise after this."
        confirmLabel="Resubmit for final score"
        cancelLabel="Cancel"
        isPending={submitWork.isPending}
        errorMessage={resubmitError}
        onConfirm={() => void handleConfirmResubmit()}
      />
      <ConfirmDialog
        open={isAbandonOpen}
        onOpenChange={(open) => {
          setIsAbandonOpen(open);
          if (!open) setAbandonError(null);
        }}
        title="Abandon ticket?"
        description="This will be marked abandoned and a new ticket issued — your work stays on record. Your mentor conversation is kept and the branch stays in your repository. You can't abandon a ticket after submitting."
        confirmLabel="Abandon ticket"
        cancelLabel="Keep working"
        destructive
        isPending={abandon.isPending}
        errorMessage={abandonError}
        onConfirm={() => void handleConfirmAbandon()}
      />
    </div>
  );
}
