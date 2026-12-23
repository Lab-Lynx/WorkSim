import { useCallback } from 'react';
import { useMe } from '@/hooks/auth/useMe';
import { useSubscription } from '@/hooks/billing/useSubscription';
import { useGitHubConnection } from '@/hooks/github/useGitHubConnection';
import { useCurrentTicket } from '@/hooks/tickets/useCurrentTicket';
import { userRepos } from '@/lib/tracks';
import type {
  GitHubConnectionSummary,
  StarterTemplate,
  SubscriptionStatusResponse,
  Ticket,
  User,
} from '@/types';

export type SetupStepKey = 'verify_email' | 'connect_github' | 'create_repo' | 'get_ticket';
export type SetupStepStatus = 'done' | 'todo' | 'loading' | 'error';

export interface SetupStep {
  key: SetupStepKey;
  status: SetupStepStatus;
  label: string;
  detail: string | null;
}

export interface SetupProgress {
  /** Always four, in this order: verify_email, connect_github, create_repo, get_ticket. */
  steps: SetupStep[];
  /** The first step to do. Null when all are done, or when we cannot tell yet. */
  nextStep: SetupStepKey | null;
  /** The first three steps are done. */
  setupComplete: boolean;
  /** Setup is complete, there is no active ticket, and a pass is not needed first. */
  canGetTicket: boolean;
  /** The free tickets are used and there is no active pass. */
  needsPass: boolean;
  /** The tracks with a repository, the oldest first. */
  tracks: StarterTemplate[];
}

export interface QueryStateInput<T> {
  status: 'pending' | 'error' | 'success';
  data: T | undefined;
}

export interface GetSetupProgressInput {
  me: QueryStateInput<User>;
  subscription: QueryStateInput<SubscriptionStatusResponse>;
  connection: QueryStateInput<GitHubConnectionSummary>;
  currentTicket: QueryStateInput<Ticket | null>;
}

function stepStatus<T>(query: QueryStateInput<T>, isDone: (data: T) => boolean): SetupStepStatus {
  if (query.status === 'pending') return 'loading';
  if (query.status === 'error' || query.data === undefined) return 'error';
  return isDone(query.data) ? 'done' : 'todo';
}

/** The first-run steps (Doc 16 §16.9). They come from the server's data and are never stored. */
export function getSetupProgress({
  me,
  subscription,
  connection,
  currentTicket,
}: GetSetupProgressInput): SetupProgress {
  const { connected = false, githubLogin = null, repo = null } = connection.data ?? {};

  const steps: SetupStep[] = [
    {
      key: 'verify_email',
      status: stepStatus(me, (user) => user.emailVerifiedAt !== null),
      label: 'Verify your email',
      detail: me.data?.email ?? null,
    },
    {
      key: 'connect_github',
      status: stepStatus(connection, (data) => data.connected),
      label: !connected && repo ? 'Reconnect GitHub' : 'Connect GitHub',
      detail: connected && githubLogin ? `Connected as @${githubLogin}` : null,
    },
    {
      key: 'create_repo',
      status: stepStatus(connection, (data) => data.repo !== null),
      label: 'Create your starter repository',
      detail: repo?.fullName ?? null,
    },
    {
      key: 'get_ticket',
      status: stepStatus(currentTicket, (ticket) => ticket !== null),
      label: 'Get your first ticket',
      detail: null,
    },
  ];

  const setupComplete = steps.slice(0, 3).every((step) => step.status === 'done');

  // Without an answer from the server we do not block the user. The server checks again anyway.
  const access = subscription.data;
  const needsPass = access?.hasAccess === false && access.freeTickets?.remaining === 0;

  const next = steps.find((step) => step.status !== 'done');
  return {
    steps,
    nextStep: next?.status === 'todo' ? next.key : null,
    setupComplete,
    canGetTicket:
      setupComplete &&
      !needsPass &&
      currentTicket.status === 'success' &&
      currentTicket.data === null,
    needsPass,
    tracks: userRepos(connection.data).map((repo) => repo.starterTemplate),
  };
}

/** getSetupProgress with live data. `retry` loads only the parts that failed. */
export function useSetupProgress(): SetupProgress & { retry: () => void } {
  const me = useMe();
  const subscription = useSubscription();
  const connection = useGitHubConnection();
  const currentTicket = useCurrentTicket();

  const retry = useCallback(() => {
    for (const query of [me, subscription, connection, currentTicket]) {
      if (query.isError) void query.refetch();
    }
  }, [me, subscription, connection, currentTicket]);

  return { ...getSetupProgress({ me, subscription, connection, currentTicket }), retry };
}
