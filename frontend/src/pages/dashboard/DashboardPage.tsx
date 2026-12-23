import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Flame, Tag, Target, Trophy } from 'lucide-react';
import { useMe } from '@/hooks/auth/useMe';
import { useSetupProgress } from '@/hooks/useSetupProgress';
import { useCurrentTicket } from '@/hooks/tickets/useCurrentTicket';
import { useAssignTicket } from '@/hooks/tickets/useAssignTicket';
import { useSubscription } from '@/hooks/billing/useSubscription';
import { useExperienceProfile } from '@/hooks/profile/useExperienceProfile';
import { useSubmissions } from '@/hooks/submissions/useSubmissions';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import PageHeading from '@/components/common/PageHeading';
import CurrentTicketCard from '@/features/dashboard/components/CurrentTicketCard';
import MentorCard from '@/features/dashboard/components/MentorCard';
import { ScoreTrendChart } from '@/features/dashboard/components/ScoreTrendChart';
import SetupPanel from '@/features/dashboard/components/SetupPanel';
import StatCard from '@/features/dashboard/components/StatCard';
import PullRequestList from '@/features/submissions/components/PullRequestList';
import { mapApiError, type UiError } from '@/lib/api/errors';
import { formatDate } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import type { GitHubConnectionSummary, SubscriptionStatusResponse, StarterTemplate, Ticket } from '@/types';

const TREND_LIMIT = 10;
const PULL_REQUEST_LIMIT = 4;

function passText(access: SubscriptionStatusResponse | undefined): string {
  if (!access) return '—';
  if (access.hasAccess && access.subscription) {
    return `Active until ${formatDate(access.subscription.currentPeriodEnd)}`;
  }
  return access.freeTickets?.remaining === 0 ? 'No active pass' : 'Free trial';
}

export default function DashboardPage() {
  useDocumentTitle('Dashboard');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: user } = useMe();
  const progress = useSetupProgress();
  const currentTicket = useCurrentTicket();
  const assignTicket = useAssignTicket();
  const { data: access } = useSubscription({ retry: false });
  const profileQuery = useExperienceProfile({ retry: false });
  const submissionsQuery = useSubmissions({ retry: false });
  const [getError, setGetError] = useState<UiError | null>(null);
  const [getErrorLink, setGetErrorLink] = useState<{ to: string; label: string } | null>(null);

  const firstName = user?.name?.split(' ')[0] ?? 'there';
  const freeTickets = access?.freeTickets;
  const hasPass = access?.hasAccess === true;

  // The server sends the newest first. The chart goes from old to new.
  const scored = (profileQuery.data ?? []).flatMap(({ ticketId, completedAt, evaluation }) =>
    evaluation.scores
      ? [{ ticket: ticketId.slice(0, 8), date: completedAt, score: evaluation.scores.total }]
      : []
  );
  const averageScore =
    scored.length > 0
      ? Math.round(scored.reduce((sum, { score }) => sum + score, 0) / scored.length)
      : null;
  const pullRequests = (submissionsQuery.data ?? []).slice(0, PULL_REQUEST_LIMIT);

  const hasHistory = (profileQuery.data?.length ?? 0) > 0 || (submissionsQuery.data?.length ?? 0) > 0;
  const isFirstRun = !hasHistory && !currentTicket.data && !progress.needsPass;
  const showsSetup = !progress.setupComplete || (isFirstRun && progress.canGetTicket);

  const handleGetTicket = async (track?: StarterTemplate) => {
    setGetError(null);
    setGetErrorLink(null);

    try {
      const ticket = await assignTicket.mutateAsync(track);
      navigate(`/tickets/${ticket.id}`);
    } catch (error: unknown) {
      const uiError = mapApiError(error);

      if (uiError.status === 402) {
        setGetErrorLink({ to: '/billing', label: 'Go to billing' });
      } else if (uiError.action === 'verify_email') {
        setGetErrorLink({ to: '/settings', label: 'Verify your email' });
      } else if (uiError.action === 'reconnect_github') {
        setGetErrorLink({ to: '/github', label: 'Reconnect GitHub' });
      } else if (uiError.status === 409) {
        await Promise.all([
          queryClient.refetchQueries({ queryKey: queryKeys.currentTicket }),
          queryClient.refetchQueries({ queryKey: queryKeys.githubConnection }),
        ]);

        const assignedTicket = queryClient.getQueryData<Ticket | null>(queryKeys.currentTicket);
        if (assignedTicket) {
          navigate(`/tickets/${assignedTicket.id}`);
          return;
        }

        const connection = queryClient.getQueryData<GitHubConnectionSummary>(
          queryKeys.githubConnection,
        );
        if (connection?.repo === null) {
          setGetErrorLink({ to: '/github', label: 'Create your starter repository' });
        }
      }

      setGetError(uiError);
    }
  };

  const getTicket = {
    tracks: progress.tracks,
    isGetting: assignTicket.isPending,
    error: getError,
    errorLink: getErrorLink,
    onGetTicket: (track?: StarterTemplate) => void handleGetTicket(track),
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 pb-4 sm:flex-row sm:items-start">
        <PageHeading>Welcome back, {firstName}</PageHeading>
        <div className="flex shrink-0 flex-col gap-1">
          <p className="text-xs font-medium text-muted-foreground">Subscription</p>
          <p className="font-heading text-lg">{passText(access)}</p>
        </div>
      </div>

      {showsSetup && (
        <SetupPanel progress={progress} onRetry={progress.retry} getTicket={getTicket} />
      )}

      {!(showsSetup && isFirstRun) && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard
              icon={Trophy}
              label="Tickets completed"
              value={String(profileQuery.data?.length ?? '—')}
              hint="Completed work samples"
            />
            <StatCard
              icon={Target}
              label="Average score"
              value={averageScore !== null ? `${averageScore} / 100` : '—'}
              hint="Across completed tickets"
            />
            <StatCard
              icon={Flame}
              label="Tickets started"
              value={freeTickets ? String(freeTickets.used) : '—'}
              hint={hasPass ? 'All your tickets so far' : 'Counts toward your free tickets'}
            />
            <StatCard
              icon={Tag}
              label="Free tickets left"
              value={freeTickets ? `${freeTickets.remaining} / ${freeTickets.limit}` : '—'}
              hint={hasPass ? 'You have an active pass' : 'Get a pass to keep practicing'}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section className="flex min-h-64 flex-col gap-3 rounded-xl border border-border bg-card p-6 lg:col-span-2">
              <div className="flex flex-col gap-1">
                <p className="text-xs font-medium text-muted-foreground">Active ticket</p>
                <h2 className="font-heading text-lg leading-snug font-semibold">Current work</h2>
              </div>
              <CurrentTicketCard
                query={{
                  status: currentTicket.status,
                  ticket: currentTicket.data,
                  error: currentTicket.error ? mapApiError(currentTicket.error) : null,
                  refetch: () => void currentTicket.refetch(),
                }}
                canGetTicket={progress.canGetTicket}
                tracks={getTicket.tracks}
                getBlockedReason={
                  !progress.setupComplete
                    ? 'Finish setup to get a ticket.'
                    : progress.needsPass
                      ? 'You used your free tickets. Get a pass to continue.'
                      : null
                }
                isGetting={getTicket.isGetting}
                getError={getError}
                getErrorLink={getErrorLink}
                onGetTicket={getTicket.onGetTicket}
              />
            </section>
            <MentorCard ticketId={currentTicket.data?.id ?? null} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-border bg-card p-6">
              <h2 className="text-sm font-semibold">Score trend</h2>
              {scored.length > 0 ? (
                <ScoreTrendChart data={scored.slice(0, TREND_LIMIT).reverse()} />
              ) : (
                <p className="py-16 text-center text-sm text-muted-foreground">
                  Complete your first ticket to see your score trend.
                </p>
              )}
            </section>
            <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6">
              <h2 className="text-sm font-semibold">Recent pull requests</h2>
              {pullRequests.length > 0 ? (
                <PullRequestList items={pullRequests} />
              ) : (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  The pull requests you submit show here.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
