import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SetupPanel from '@/features/dashboard/components/SetupPanel';
import type { SetupProgress, SetupStepKey, SetupStepStatus } from '@/hooks/useSetupProgress';
import * as client from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

const labels: Record<SetupStepKey, string> = {
  verify_email: 'Verify your email',
  connect_github: 'Connect GitHub',
  create_repo: 'Create your starter repository',
  get_ticket: 'Get your first ticket',
};
const keys = Object.keys(labels) as SetupStepKey[];

function progressAt(key: SetupStepKey, status: SetupStepStatus = 'todo'): SetupProgress {
  const index = keys.indexOf(key);
  return {
    steps: keys.map((stepKey, i) => ({
      key: stepKey,
      label: labels[stepKey],
      detail: null,
      status: i < index ? 'done' : i === index ? status : 'todo',
    })),
    nextStep: status === 'todo' ? key : null,
    setupComplete: index === 3,
    canGetTicket: index === 3,
    needsPass: false,
    tracks: [],
  };
}

function renderPanel(progress: SetupProgress) {
  const onRetry = vi.fn();
  const onGetTicket = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <SetupPanel
          progress={progress}
          onRetry={onRetry}
          getTicket={{ tracks: [], isGetting: false, error: null, errorLink: null, onGetTicket }}
        />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { onRetry, onGetTicket };
}

describe('SetupPanel', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows only the current step, and marks it in the list', () => {
    renderPanel(progressAt('verify_email'));

    expect(screen.getByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Send the link again' })).toHaveAttribute(
      'href',
      '/settings'
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'step');
  });

  it('goes to GitHub from the connect step', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    vi.spyOn(client, 'apiRequest').mockResolvedValue({
      statusCode: 200,
      message: 'OK',
      data: { authorizeUrl: 'https://github.com/login/oauth/authorize?x=1' },
    });
    renderPanel(progressAt('connect_github'));

    fireEvent.click(screen.getByRole('button', { name: 'Connect GitHub' }));

    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://github.com/login/oauth/authorize?x=1')
    );
    expect(screen.getByRole('button', { name: /redirecting/i })).toBeDisabled();
  });

  it('shows why GitHub could not be opened, and lets the user try again', async () => {
    vi.spyOn(client, 'apiRequest').mockRejectedValue(new ApiError(503, 'GitHub is down', 'api'));
    renderPanel(progressAt('connect_github'));

    fireEvent.click(screen.getByRole('button', { name: 'Connect GitHub' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Connect GitHub' })).toBeEnabled();
  });

  it('creates the repository for the chosen track', async () => {
    const api = vi.spyOn(client, 'apiRequest').mockResolvedValue({
      statusCode: 201,
      message: 'OK',
      data: { repo: { fullName: 'a/b', starterTemplate: 'django', defaultBranch: 'main' } },
    });
    renderPanel(progressAt('create_repo'));

    fireEvent.click(screen.getByLabelText(/django/i));
    fireEvent.click(screen.getByRole('button', { name: 'Create repository' }));

    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('POST', '/github/repo', {
        body: { starterTemplate: 'django', repoName: 'work-simulator' },
      })
    );
  });

  it('keeps the form and shows the message when the repository is not created', async () => {
    vi.spyOn(client, 'apiRequest').mockRejectedValue(new ApiError(409, 'Name is taken', 'api'));
    renderPanel(progressAt('create_repo'));

    fireEvent.click(screen.getByLabelText(/react/i));
    fireEvent.click(screen.getByRole('button', { name: 'Create repository' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText(/react/i)).toBeChecked();
  });

  it('gets the first ticket in the last step', () => {
    const { onGetTicket } = renderPanel(progressAt('get_ticket'));

    expect(screen.getByRole('heading', { name: 'Your workspace is ready' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Get your first ticket' }));
    expect(onGetTicket).toHaveBeenCalledOnce();
  });

  it('waits while a step loads, and offers a retry when it fails', () => {
    renderPanel(progressAt('connect_github', 'loading'));
    expect(screen.getByRole('status', { name: 'Loading your setup' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    const { onRetry } = renderPanel(progressAt('connect_github', 'error'));
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
