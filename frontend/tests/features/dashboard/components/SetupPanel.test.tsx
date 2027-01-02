import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXPLAINERS } from '@/content/explainers';
import { SETUP_REPO_NOTE, WORKFLOW_PRIMER } from '@/content/onboarding';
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

/** What the server knows once a step is reached. The email is known from the first step on. */
const details: Record<SetupStepKey, string | null> = {
  verify_email: 'learner@example.com',
  connect_github: 'Connected as @kira07sj',
  create_repo: 'kira07sj/work-simulator',
  get_ticket: null,
};

function progressAt(key: SetupStepKey, status: SetupStepStatus = 'todo'): SetupProgress {
  const index = keys.indexOf(key);
  return {
    steps: keys.map((stepKey, i) => ({
      key: stepKey,
      label: labels[stepKey],
      detail: stepKey === 'verify_email' || i < index ? details[stepKey] : null,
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
  const utils = render(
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
  return { onRetry, onGetTicket, ...utils };
}

describe('SetupPanel', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('starts with email verification as step 1/4', () => {
    renderPanel(progressAt('verify_email'));

    expect(screen.getByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
    expect(screen.getByText(/learner@example\.com/)).toBeInTheDocument();
    expect(screen.getByText('1/4')).toBeInTheDocument();
  });

  it('sends the verification link again from the first step, without leaving the page', async () => {
    const api = vi.spyOn(client, 'apiRequest').mockResolvedValue({
      statusCode: 200,
      message: 'Verification email sent.',
      data: null,
    });
    renderPanel(progressAt('verify_email'));

    fireEvent.click(screen.getByRole('button', { name: 'Send the link again' }));

    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('POST', '/auth/resend-verification', {
        body: { email: 'learner@example.com' },
      })
    );
    expect(await screen.findByText('Verification email sent.')).toBeInTheDocument();
  });

  it('goes to GitHub from the connect step (2/4)', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    vi.spyOn(client, 'apiRequest').mockResolvedValue({
      statusCode: 200,
      message: 'OK',
      data: { authorizeUrl: 'https://github.com/login/oauth/authorize?x=1' },
    });
    renderPanel(progressAt('connect_github'));

    expect(screen.getByRole('heading', { name: 'Get Started' })).toBeInTheDocument();
    expect(screen.getByText('2/4')).toBeInTheDocument();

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

  it('shows GitHub Connected confirmation before track selection and creates the repo', async () => {
    const api = vi.spyOn(client, 'apiRequest').mockResolvedValue({
      statusCode: 201,
      message: 'OK',
      data: { repo: { fullName: 'kira07sj/work-simulator', starterTemplate: 'django', defaultBranch: 'main' } },
    });
    renderPanel(progressAt('create_repo'));

    expect(screen.getByRole('heading', { name: 'GitHub Connected' })).toBeInTheDocument();
    expect(screen.getByText('@kira07sj')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByRole('heading', { name: 'Choose Track' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create a repo' })).toBeDisabled();

    fireEvent.click(screen.getByLabelText(/django/i));
    fireEvent.click(screen.getByRole('button', { name: 'Create backend repo' }));

    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('POST', '/github/repo', {
        body: { starterTemplate: 'django', repoName: 'work-simulator' },
      })
    );

    expect(await screen.findByRole('heading', { name: 'Repo is created' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Link to repo' })).toHaveAttribute(
      'href',
      'https://github.com/kira07sj/work-simulator'
    );
  });

  it('keeps the selected track and shows the error when the repository is not created', async () => {
    vi.spyOn(client, 'apiRequest').mockRejectedValue(new ApiError(409, 'Name is taken', 'api'));
    renderPanel(progressAt('create_repo'));

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByLabelText(/react/i));
    fireEvent.click(screen.getByRole('button', { name: 'Create frontend repo' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText(/react/i)).toBeChecked();
  });

  it('gets the first ticket in the last step (4/4)', () => {
    const { onGetTicket } = renderPanel(progressAt('get_ticket'));

    expect(screen.getByRole('heading', { name: 'Your workspace is ready' })).toBeInTheDocument();
    expect(screen.getByText('4/4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Get your first ticket' }));
    expect(onGetTicket).toHaveBeenCalledOnce();
  });

  it('advises reading the starter repository before the first ticket, and links to it', () => {
    renderPanel(progressAt('get_ticket'));

    expect(
      screen.getByRole('heading', { name: SETUP_REPO_NOTE.title })
    ).toBeInTheDocument();
    expect(screen.getByText(SETUP_REPO_NOTE.lines[0]!)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open your repository on GitHub/ })).toHaveAttribute(
      'href',
      'https://github.com/kira07sj/work-simulator'
    );
  });

  it('explains branch, pull request, CI and code review before the first ticket', () => {
    renderPanel(progressAt('get_ticket'));

    expect(screen.getByRole('heading', { name: WORKFLOW_PRIMER.title })).toBeInTheDocument();
    for (const topic of WORKFLOW_PRIMER.topics) {
      const explainer = EXPLAINERS[topic];
      expect(screen.getByText(explainer.term)).toBeInTheDocument();
      expect(screen.getByText(explainer.whatItIs)).toBeInTheDocument();
      expect(screen.getByText(explainer.onWorkSim)).toBeInTheDocument();
    }
  });

  it('keeps the primer and the repository advice out of the earlier steps', () => {
    renderPanel(progressAt('connect_github'));

    expect(screen.queryByText(WORKFLOW_PRIMER.title)).not.toBeInTheDocument();
    expect(screen.queryByText(SETUP_REPO_NOTE.title)).not.toBeInTheDocument();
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
