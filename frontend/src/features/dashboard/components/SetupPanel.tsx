import { useState } from 'react';
import { Link } from 'react-router-dom';
import ErrorState from '@/components/common/ErrorState';
import SubmitButton from '@/components/common/SubmitButton';
import RepoCreateForm from '@/components/github/RepoCreateForm';
import { Button } from '@/components/ui/button';
import { Stepper } from '@/components/ui/stepper';
import { useCreateRepo } from '@/hooks/github/useCreateRepo';
import { useStartGitHubConnect } from '@/hooks/github/useStartGitHubConnect';
import type { SetupProgress, SetupStepKey } from '@/hooks/useSetupProgress';
import { mapApiError, type UiError } from '@/lib/api/errors';
import type { CreateRepoInput } from '@/schemas/github.schemas';
import GetTicketAction, { type GetTicketActionProps } from './GetTicketAction';

export interface SetupPanelProps {
  progress: SetupProgress;
  onRetry: () => void;
  getTicket: Omit<GetTicketActionProps, 'label'>;
}

const stepText: Record<SetupStepKey, { title: string; text: string }> = {
  verify_email: {
    title: 'Verify your email',
    text: 'We sent you a link. Open it, then come back to this page.',
  },
  connect_github: {
    title: 'Connect GitHub',
    text: 'WorkSim creates a practice repository in your account and reads your pull requests to review them. It does not touch your other repositories.',
  },
  create_repo: {
    title: 'Choose your track',
    text: 'WorkSim creates a practice repository with starter code for the track you choose.',
  },
  get_ticket: {
    title: 'Your workspace is ready',
    text: 'Get your first ticket. Your first 3 tickets are free.',
  },
};

function ConnectGitHub(): React.JSX.Element {
  const { connect, isConnecting, error } = useStartGitHubConnect();
  return (
    <div className="flex flex-col items-center gap-4">
      <SubmitButton
        type="button"
        isPending={isConnecting}
        pendingLabel="Redirecting to GitHub…"
        onClick={() => void connect()}
      >
        Connect GitHub
      </SubmitButton>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
        </p>
      )}
    </div>
  );
}

function ChooseTrack(): React.JSX.Element {
  const createRepo = useCreateRepo();
  const [error, setError] = useState<UiError | null>(null);

  const handleSubmit = async (values: CreateRepoInput) => {
    setError(null);
    try {
      await createRepo.mutateAsync(values);
    } catch (cause: unknown) {
      setError(mapApiError(cause));
    }
  };

  return (
    <div className="w-full max-w-lg text-left">
      <RepoCreateForm
        onSubmit={handleSubmit}
        isPending={createRepo.isPending}
        error={error}
        blocked={null}
      />
    </div>
  );
}

/** The first-run steps (Doc 16 §16.9). It shows one step at a time, and hides when all are done. */
export default function SetupPanel({
  progress,
  onRetry,
  getTicket,
}: SetupPanelProps): React.JSX.Element {
  const current = progress.steps.findIndex((step) => step.status !== 'done');
  const step = progress.steps[current];
  const isLoading = step?.status === 'loading';

  const renderAction = () => {
    switch (step?.key) {
      case 'verify_email':
        return (
          <Button asChild>
            <Link to="/settings">Send the link again</Link>
          </Button>
        );
      case 'connect_github':
        return <ConnectGitHub />;
      case 'create_repo':
        return <ChooseTrack />;
      case 'get_ticket':
        return <GetTicketAction label="Get your first ticket" {...getTicket} />;
      default:
        return null;
    }
  };

  return (
    <section
      aria-label="Set up your workspace"
      className="flex flex-col items-center gap-8 rounded-xl border border-border bg-background px-5 py-10 text-center md:py-14"
    >
      <Stepper
        label="Setup steps"
        steps={progress.steps.map(({ key, label }) => ({ id: key, label }))}
        current={current === -1 ? progress.steps.length : current}
        className="max-sm:flex-col sm:justify-center"
      />
      {isLoading ? (
        <div role="status" aria-label="Loading your setup" className="flex flex-col items-center gap-3">
          <div className="h-9 w-64 animate-pulse rounded bg-muted" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
        </div>
      ) : step?.status === 'error' ? (
        <ErrorState message={`Couldn't load "${step.label}".`} onRetry={onRetry} />
      ) : (
        step && (
          <>
            <div className="flex max-w-md flex-col gap-3">
              <h2 className="font-heading text-3xl leading-tight tracking-[-0.025em] md:text-[39px]">
                {stepText[step.key].title}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {stepText[step.key].text}
              </p>
              {step.key === 'create_repo' && progress.steps[1]?.detail && (
                <p className="text-sm font-medium">{progress.steps[1].detail}</p>
              )}
            </div>
            {renderAction()}
          </>
        )
      )}
    </section>
  );
}
