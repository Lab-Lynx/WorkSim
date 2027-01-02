import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  GitBranch,
  Plus,
} from 'lucide-react';
import { useSubmissions } from '@/hooks/submissions/useSubmissions';
import { friendlyMessage } from '@/lib/api/friendly-error';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import { useGitHubConnection } from '@/hooks/github/useGitHubConnection';
import { useStartGitHubConnect } from '@/hooks/github/useStartGitHubConnect';
import { useDisconnectGitHub } from '@/hooks/github/useDisconnectGitHub';
import { useCreateRepo } from '@/hooks/github/useCreateRepo';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { parseGitHubOAuthResult } from '@/lib/github';
import { TRACKS, userRepos } from '@/lib/tracks';
import { mapApiError, type UiError } from '@/lib/api/errors';
import GitHubConnectionCard from '@/components/github/GitHubConnectionCard';
import RepoCreateForm from '@/components/github/RepoCreateForm';
import RepoSummary from '@/components/github/RepoSummary';
import SetupRepoNote from '@/components/github/SetupRepoNote';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { CreateRepoInput } from '@/schemas/github.schemas';
import type { GitHubConnectionSummary } from '@/types';
import PullRequestList from '@/features/submissions/components/PullRequestList';
import PageHeading from '@/components/common/PageHeading';

const RECENT_PR_LIMIT = 5;

export default function GitHubSetupPage(): React.JSX.Element {
  useDocumentTitle('GitHub and repository');

  const [searchParams, setSearchParams] = useSearchParams();
  const [oauthResult, setOAuthResult] = useState(() => parseGitHubOAuthResult(searchParams));
  const [isDisconnectDialogOpen, setIsDisconnectDialogOpen] = useState(false);
  const [disconnectError, setDisconnectError] = useState<string | null>(null);
  const [repoError, setRepoError] = useState<UiError | null>(null);
  const [isCreatingRepo, setIsCreatingRepo] = useState(false);
  const [createdRepo, setCreatedRepo] = useState<string | null>(null);
  const createdHeadingRef = useRef<HTMLHeadingElement>(null);

  const connectionQuery = useGitHubConnection();
  const connection: GitHubConnectionSummary = connectionQuery.data ?? {
    connected: false,
    githubLogin: null,
    repo: null,
  };
  const repos = userRepos(connection);
  const canCreateRepo = repos.length < TRACKS.length;
  const showsForm = repos.length === 0 || (isCreatingRepo && canCreateRepo);
  const submissionsQuery = useSubmissions({ enabled: connection.connected });
  const recentSubmissions = (submissionsQuery.data ?? []).slice(0, RECENT_PR_LIMIT);
  const { connect, isConnecting, error: connectError } = useStartGitHubConnect();
  const disconnectMutation = useDisconnectGitHub();
  const createRepoMutation = useCreateRepo();

  useEffect(() => {
    const result = parseGitHubOAuthResult(searchParams);
    if (!result) return;

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('github');
    nextParams.delete('reason');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  // The new repository is on the page only after the connection loads again.
  const createdIsShown = !showsForm && repos.some((repo) => repo.fullName === createdRepo);
  useEffect(() => {
    if (createdIsShown) createdHeadingRef.current?.focus();
  }, [createdIsShown, createdRepo]);

  const handleConfirmDisconnect = async () => {
    setDisconnectError(null);
    try {
      await disconnectMutation.mutateAsync();
      setIsDisconnectDialogOpen(false);
    } catch (error: unknown) {
      const mappedError = mapApiError(error);
      if (mappedError.status === 404) {
        setIsDisconnectDialogOpen(false);
        await connectionQuery.refetch();
        return;
      }
      if (mappedError.status === 403) {
        await connectionQuery.refetch();
      }
      setDisconnectError(mappedError.message);
    }
  };

  const handleCreateRepo = async (values: CreateRepoInput) => {
    setRepoError(null);
    try {
      const created = await createRepoMutation.mutateAsync(values);
      setCreatedRepo(created.fullName);
      setIsCreatingRepo(false);
    } catch (error: unknown) {
      const mappedError = mapApiError(error);
      setRepoError(mappedError);
      if (mappedError.status === 403) {
        await connectionQuery.refetch();
      }
    }
  };

  const blocked = !connection.connected
    ? {
        message: 'Connect GitHub to create your repository.',
        linkTo: '#github-connection',
        linkLabel: 'Connect GitHub',
      }
    : null;

  return (
    <div className="mx-auto flex w-full max-w-[822px] flex-col gap-6">
      <PageHeading description="Your repositories are provisioned automatically for each ticket and kept in sync with your submissions.">
        GitHub and repository
      </PageHeading>

      <Card id="github-connection">
        <CardContent>
          <div className="flex items-center gap-3 border-b border-border pb-5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-foreground text-background">
              <GitBranch className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">GitHub</span>
                {connection.connected ? (
                  <Badge variant="secondary" className="gap-1">
                    <Check className="size-3" />
                    Connected
                  </Badge>
                ) : (
                  <Badge variant="outline">Not connected</Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {connection.githubLogin ? `@${connection.githubLogin}` : 'Connect to continue setup'}
              </p>
            </div>
          </div>
        </CardContent>
        <CardContent>
          <GitHubConnectionCard
            connection={connection}
            oauthResult={oauthResult}
            onDismissResult={() => setOAuthResult(null)}
            isConnecting={isConnecting}
            connectError={connectError}
            onConnect={() => void connect()}
            onDisconnectClick={() => {
              setDisconnectError(null);
              setIsDisconnectDialogOpen(true);
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-sans text-sm font-semibold">
            {repos.length > 1 ? 'Your repositories' : 'Current task repository'}
          </CardTitle>
          <CardDescription className="break-words">
            {repos.length > 1
              ? 'One for each track. Your next ticket can come from any of them.'
              : repos[0]
                ? `Provisioned as ${repos[0].fullName}`
                : 'Create your starter repository to begin tickets'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5" aria-label="Starter repository">
          {repos.length > 0 && <SetupRepoNote />}
          {repos.map((repo) => (
            <div key={repo.fullName} className="border-b border-border pb-5">
              <RepoSummary
                ref={repo.fullName === createdRepo ? createdHeadingRef : undefined}
                repo={repo}
              />
            </div>
          ))}
          {showsForm && (
            <RepoCreateForm
              onSubmit={handleCreateRepo}
              isPending={createRepoMutation.isPending}
              error={repoError}
              blocked={blocked}
              taken={repos.map((repo) => repo.starterTemplate)}
            />
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild variant={showsForm ? 'outline' : 'default'}>
              <Link to="/tickets">
                Continue working
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            {repos.length > 0 && canCreateRepo && (
              <Button
                variant={isCreatingRepo ? 'ghost' : 'brand'}
                type="button"
                onClick={() => {
                  setRepoError(null);
                  setIsCreatingRepo(!isCreatingRepo);
                }}
              >
                {isCreatingRepo ? (
                  'Cancel'
                ) : (
                  <>
                    <Plus data-icon="inline-start" />
                    Create repo
                  </>
                )}
              </Button>
            )}
          </div>
          {!canCreateRepo && (
            <p className="text-sm text-muted-foreground">You have a repository for every track.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-sans text-sm font-semibold">Recent pull requests</CardTitle>
        </CardHeader>
        <CardContent>
          {!connection.connected ? (
            <EmptyState
              title="Nothing to show yet"
              description="Connect GitHub to see the pull requests you submit."
            />
          ) : submissionsQuery.isLoading ? (
            <div role="status" aria-label="Loading pull requests" className="h-16 animate-pulse rounded-md bg-muted" />
          ) : submissionsQuery.isError ? (
            <ErrorState
              message={friendlyMessage(submissionsQuery.error, 'We could not load your pull requests.')}
              onRetry={() => void submissionsQuery.refetch()}
            />
          ) : recentSubmissions.length === 0 ? (
            <EmptyState
              title="No pull requests yet"
              description="Pull requests you submit for evaluation will appear here."
            />
          ) : (
            <PullRequestList items={recentSubmissions} />
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={isDisconnectDialogOpen}
        onOpenChange={(open) => {
          setIsDisconnectDialogOpen(open);
          if (!open) setDisconnectError(null);
        }}
        title="Disconnect GitHub account?"
        description="Disconnecting will prevent WorkSim from pushing code updates or grading your active tickets."
        confirmLabel="Disconnect"
        cancelLabel="Cancel"
        destructive
        isPending={disconnectMutation.isPending}
        errorMessage={disconnectError}
        onConfirm={() => void handleConfirmDisconnect()}
      />
    </div>
  );
}
