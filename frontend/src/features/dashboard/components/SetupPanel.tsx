import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCheck, Ticket } from 'lucide-react';
import ErrorState from '@/components/common/ErrorState';
import SubmitButton from '@/components/common/SubmitButton';
import { Button } from '@/components/ui/button';
import { useCreateRepo } from '@/hooks/github/useCreateRepo';
import { useStartGitHubConnect } from '@/hooks/github/useStartGitHubConnect';
import type { SetupProgress } from '@/hooks/useSetupProgress';
import { mapApiError, type UiError } from '@/lib/api/errors';
import { TRACKS } from '@/lib/tracks';
import { cn } from '@/lib/utils';
import type { StarterTemplate } from '@/types';
import GetTicketAction, { type GetTicketActionProps } from './GetTicketAction';

export interface SetupPanelProps {
  progress: SetupProgress;
  onRetry: () => void;
  getTicket: Omit<GetTicketActionProps, 'label'>;
}

const TOTAL_STEPS = 4;

const DARK_PILL_BUTTON =
  'rounded-full bg-[#0a0a0a] px-7 text-white hover:bg-[#0a0a0a]/90 dark:bg-white dark:text-[#0a0a0a] dark:hover:bg-white/90';

const HEADING_CLASS =
  'font-heading text-4xl leading-tight tracking-[-0.02em] text-foreground md:text-[2.75rem]';

function OrangeBadge({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="flex size-20 items-center justify-center rounded-full bg-[#e07a4b] text-white shadow-sm"
    >
      {children}
    </div>
  );
}

function StepCounter({ step }: { step: number }): React.JSX.Element {
  return (
    <p className="text-xs font-medium text-muted-foreground" aria-label={`Step ${step} of ${TOTAL_STEPS}`}>
      {step}/{TOTAL_STEPS}
    </p>
  );
}

function ConnectGitHubStep(): React.JSX.Element {
  const { connect, isConnecting, error } = useStartGitHubConnect();

  return (
    <div className="flex max-w-md flex-col items-center gap-6">
      <img
        src="/flower.png"
        alt=""
        aria-hidden="true"
        className="h-36 w-auto object-contain select-none"
      />
      <div className="space-y-3">
        <h2 className={HEADING_CLASS}>Get Started</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          WorkSim creates a practice repository in your account and reads your pull requests to
          evaluate them.
        </p>
      </div>
      <SubmitButton
        type="button"
        isPending={isConnecting}
        pendingLabel="Redirecting to GitHub…"
        onClick={() => void connect()}
        className={DARK_PILL_BUTTON}
      >
        Connect GitHub
      </SubmitButton>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
        </p>
      )}
      <StepCounter step={2} />
    </div>
  );
}

function GitHubConnectedStep({
  detail,
  onContinue,
}: {
  detail: string | null;
  onContinue: () => void;
}): React.JSX.Element {
  const handle = detail?.replace(/^Connected as\s+/i, '');

  return (
    <div className="flex max-w-md flex-col items-center gap-5">
      <OrangeBadge>
        <CheckCheck className="size-8" aria-hidden="true" />
      </OrangeBadge>
      {handle && <p className="text-xs font-medium text-muted-foreground">{handle}</p>}
      <div className="space-y-3">
        <h2 className={HEADING_CLASS}>GitHub Connected</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          WorkSim will not touch your other repositories. We only create a practice repository in
          your account and read your pull requests to evaluate them.
        </p>
      </div>
      <Button type="button" onClick={onContinue} className={DARK_PILL_BUTTON}>
        Continue
      </Button>
      <StepCounter step={2} />
    </div>
  );
}

function ChooseTrackStep({
  onCreated,
}: {
  onCreated: (repoFullName: string) => void;
}): React.JSX.Element {
  const createRepo = useCreateRepo();
  const [selected, setSelected] = useState<StarterTemplate | null>(null);
  const [error, setError] = useState<UiError | null>(null);

  const selectedTrack = TRACKS.find((track) => track.id === selected);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    try {
      const repo = await createRepo.mutateAsync({
        starterTemplate: selected,
        repoName: 'work-simulator',
      });
      onCreated(repo.fullName);
    } catch (cause: unknown) {
      setError(mapApiError(cause));
    }
  };

  if (createRepo.isPending) {
    return (
      <div className="flex max-w-md flex-col items-center gap-5">
        <p className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
          <span className="size-2 bg-[#e07a4b]" aria-hidden="true" />
          Creating repository
        </p>
        <div className="space-y-3">
          <h2 className={HEADING_CLASS}>Starter repo creation</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            WorkSim creates a practice repository in your account and reads your pull requests to
            evaluate them.
          </p>
        </div>
        <Button
          type="button"
          disabled
          className="rounded-full bg-[#525254] px-7 text-white opacity-90"
        >
          Processing
        </Button>
        <StepCounter step={3} />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-2xl flex-col items-center gap-6">
      <fieldset className="w-full">
        <legend className="sr-only">Choose a development track</legend>
        <div className="grid w-full gap-4 sm:grid-cols-3">
          {TRACKS.map((option) => {
            const isSelected = selected === option.id;
            const isFrontend = option.id === 'react';
            return (
              <label
                key={option.id}
                htmlFor={`onboard-track-${option.id}`}
                className={cn(
                  'flex h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-4 text-center transition-all focus-within:ring-2 focus-within:ring-ring',
                  isSelected
                    ? 'bg-[#0a0a0a] text-white shadow-md dark:bg-white dark:text-[#0a0a0a]'
                    : isFrontend
                      ? 'bg-brand-strong text-white hover:bg-brand-strong/90'
                      : 'bg-[#555558] text-white hover:bg-[#3f3f42]'
                )}
              >
                <input
                  id={`onboard-track-${option.id}`}
                  type="radio"
                  name="starterTemplate"
                  value={option.id}
                  checked={isSelected}
                  onChange={() => setSelected(option.id)}
                  className="sr-only"
                />
                <span className="text-xs opacity-80">{option.kind}</span>
                <span className="font-heading text-2xl leading-tight sm:text-[1.75rem]">
                  {option.label}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="max-w-md space-y-3">
        <h2 className={HEADING_CLASS}>Choose Track</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          WorkSim creates a practice repository in your account and reads your pull requests to
          evaluate them.
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
        </p>
      )}

      <Button
        type="submit"
        disabled={!selectedTrack}
        className={cn(
          'rounded-full px-7 text-white',
          selectedTrack
            ? DARK_PILL_BUTTON
            : 'bg-[#525254] text-white/90 hover:bg-[#525254] disabled:opacity-90'
        )}
      >
        {selectedTrack ? `Create ${selectedTrack.kind.toLowerCase()} repo` : 'Create a repo'}
      </Button>

      <StepCounter step={3} />
    </form>
  );
}

function RepoCreatedStep({
  repoFullName,
  onContinue,
}: {
  repoFullName: string;
  onContinue: () => void;
}): React.JSX.Element {
  return (
    <div className="flex max-w-md flex-col items-center gap-6">
      <OrangeBadge>
        <CheckCheck className="size-8" aria-hidden="true" />
      </OrangeBadge>
      <div className="space-y-3">
        <h2 className={HEADING_CLASS}>Repo is created</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          WorkSim creates a practice repository in your account and reads your pull requests to
          evaluate them.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button type="button" onClick={onContinue} className={DARK_PILL_BUTTON}>
          Continue
        </Button>
        <Button variant="outline" className="rounded-full px-6" asChild>
          <a href={`https://github.com/${repoFullName}`} target="_blank" rel="noreferrer">
            Link to repo
          </a>
        </Button>
      </div>
      <StepCounter step={3} />
    </div>
  );
}

/** Guided first-run onboarding flow, starting with email verification. */
export default function SetupPanel({
  progress,
  onRetry,
  getTicket,
}: SetupPanelProps): React.JSX.Element {
  const [githubAcked, setGithubAcked] = useState(false);
  const [createdRepoFullName, setCreatedRepoFullName] = useState<string | null>(null);

  const current = progress.steps.findIndex((step) => step.status !== 'done');
  const step = progress.steps[current];
  const isLoading = step?.status === 'loading';

  const renderContent = () => {
    if (isLoading) {
      return (
        <div role="status" aria-label="Loading your setup" className="flex flex-col items-center gap-3">
          <div className="h-9 w-64 animate-pulse rounded bg-muted" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
        </div>
      );
    }

    if (step?.status === 'error') {
      return <ErrorState message={`Couldn't load "${step.label}".`} onRetry={onRetry} />;
    }

    if (createdRepoFullName) {
      return (
        <RepoCreatedStep
          repoFullName={createdRepoFullName}
          onContinue={() => setCreatedRepoFullName(null)}
        />
      );
    }

    switch (step?.key) {
      case 'verify_email':
        return (
          <div className="flex max-w-md flex-col items-center gap-6">
            <img
              src="/flower.png"
              alt=""
              aria-hidden="true"
              className="h-36 w-auto object-contain select-none"
            />
            <div className="space-y-3">
              <h2 className={HEADING_CLASS}>Verify your email</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                We sent you a link. Open it, then come back to this page.
              </p>
            </div>
            <Button className={DARK_PILL_BUTTON} asChild>
              <Link to="/settings">Send the link again</Link>
            </Button>
            <StepCounter step={1} />
          </div>
        );

      case 'connect_github':
        return <ConnectGitHubStep />;

      case 'create_repo':
        if (!githubAcked) {
          return (
            <GitHubConnectedStep
              detail={progress.steps[1]?.detail ?? null}
              onContinue={() => setGithubAcked(true)}
            />
          );
        }
        return <ChooseTrackStep onCreated={(fullName) => setCreatedRepoFullName(fullName)} />;

      case 'get_ticket':
        return (
          <div className="flex max-w-md flex-col items-center gap-6">
            <OrangeBadge>
              <Ticket className="size-8 -rotate-45" aria-hidden="true" />
            </OrangeBadge>
            <div className="space-y-3">
              <h2 className={HEADING_CLASS}>Your workspace is ready</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Get your first ticket and start building real experience. Your first 3 tickets are
                free.
              </p>
            </div>
            <GetTicketAction label="Get your first ticket" {...getTicket} />
            <StepCounter step={4} />
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <section
      aria-label="Set up your workspace"
      className="flex flex-col items-center justify-center px-5 py-12 text-center md:py-20"
    >
      {renderContent()}
    </section>
  );
}
