import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getSetupProgress,
  useSetupProgress,
  type GetSetupProgressInput,
} from '@/hooks/useSetupProgress';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { GitHubConnectionSummary, Repo, Ticket, User } from '@/types';
import { ok, setupHook } from '../helpers/hooks';

const repo: Repo = { fullName: 'octo/app', starterTemplate: 'react', defaultBranch: 'main' };
const connection: GitHubConnectionSummary = { connected: true, githubLogin: 'octocat', repo };
const user = { id: 'u1', email: 'a@example.com', emailVerifiedAt: '2026-01-01' } as User;
const ticket = { id: 't1' } as Ticket;
const free = (remaining: number) => ({
  subscription: null,
  hasAccess: false,
  freeTickets: { limit: 3, used: 3 - remaining, remaining },
});

const success = <T,>(data: T) => ({ status: 'success' as const, data });
const progress = (input: Partial<GetSetupProgressInput> = {}) =>
  getSetupProgress({
    me: success(user),
    subscription: success(free(3)),
    connection: success(connection),
    currentTicket: success(null),
    ...input,
  });
const statuses = (input: Partial<GetSetupProgressInput>) =>
  progress(input).steps.map((step) => step.status);

describe('getSetupProgress', () => {
  it('has four steps in order: verify email, connect GitHub, create repository, get a ticket', () => {
    expect(progress().steps.map((step) => step.key)).toEqual([
      'verify_email',
      'connect_github',
      'create_repo',
      'get_ticket',
    ]);
  });

  it('starts with the email for a new user', () => {
    const result = progress({
      me: success({ ...user, emailVerifiedAt: null }),
      connection: success({ connected: false, githubLogin: null, repo: null }),
    });
    expect(result.steps.map((step) => step.status)).toEqual(['todo', 'todo', 'todo', 'todo']);
    expect(result).toMatchObject({
      nextStep: 'verify_email',
      setupComplete: false,
      canGetTicket: false,
    });
  });

  it('gives the tracks with a repository', () => {
    const django: Repo = { ...repo, starterTemplate: 'django' };
    expect(progress().tracks).toEqual(['react']);
    expect(
      progress({ connection: success({ ...connection, repos: [repo, django] }) }).tracks
    ).toEqual(['react', 'django']);
  });

  it('lets a new user take a free ticket without a pass', () => {
    expect(progress()).toMatchObject({
      nextStep: 'get_ticket',
      setupComplete: true,
      canGetTicket: true,
      needsPass: false,
    });
  });

  it('asks for a pass when the free tickets are used', () => {
    expect(progress({ subscription: success(free(0)) })).toMatchObject({
      setupComplete: true,
      canGetTicket: false,
      needsPass: true,
    });
  });

  it('does not ask for a pass when one is active', () => {
    const subscription = success({ ...free(0), hasAccess: true });
    expect(progress({ subscription })).toMatchObject({ canGetTicket: true, needsPass: false });
  });

  it('does not block the user when the access check failed. The server decides', () => {
    const subscription = { status: 'error' as const, data: undefined };
    expect(progress({ subscription }).canGetTicket).toBe(true);
  });

  it('is finished with an active ticket', () => {
    expect(progress({ currentTicket: success(ticket) })).toMatchObject({
      nextStep: null,
      canGetTicket: false,
    });
  });

  it('asks to reconnect when there is a repository but no connection', () => {
    const result = progress({
      connection: success({ connected: false, githubLogin: null, repo }),
    });
    expect(result.steps[1]).toMatchObject({ label: 'Reconnect GitHub', status: 'todo' });
    expect(result.nextStep).toBe('connect_github');
  });

  it('shows what is loading or failed, and gives no next step until we know', () => {
    const pending = { status: 'pending' as const, data: undefined };
    const error = { status: 'error' as const, data: undefined };
    expect(statuses({ connection: pending })).toEqual(['done', 'loading', 'loading', 'todo']);
    expect(statuses({ me: error })[0]).toBe('error');
    expect(progress({ me: error }).nextStep).toBeNull();
    expect(progress({ currentTicket: pending }).canGetTicket).toBe(false);
  });
});

describe('useSetupProgress', () => {
  afterEach(() => vi.restoreAllMocks());

  const answers: Record<string, unknown> = {
    '/users/me': { user },
    '/subscriptions/me': free(3),
    '/github/connection': connection,
    '/tickets/current': { ticket: null },
  };

  it('combines the four queries and never uses the bare ["ticket"] key', async () => {
    const { api, client, render } = setupHook(() => useSetupProgress());
    api.mockImplementation((async (_method: string, path: string) => ok(answers[path])) as never);

    const { result } = render();

    await waitFor(() => expect(result.current.canGetTicket).toBe(true));
    expect(client.getQueryState(queryKeys.currentTicket)).toBeDefined();
    expect(client.getQueryState(['ticket'])).toBeUndefined();
  });

  it('loads only the failed parts again', async () => {
    const { api, render } = setupHook(() => useSetupProgress());
    let broken = true;
    api.mockImplementation((async (_method: string, path: string) => {
      if (broken && path === '/github/connection') throw new ApiError(500, 'x', 'api');
      return ok(answers[path]);
    }) as never);
    const { result } = render();
    await waitFor(() => expect(result.current.steps[1].status).toBe('error'));
    await waitFor(() => expect(result.current.steps[3].status).toBe('todo'));
    api.mockClear();
    broken = false;

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.setupComplete).toBe(true));
    expect(api.mock.calls.map(([, path]) => path)).toEqual(['/github/connection']);
  });
});
