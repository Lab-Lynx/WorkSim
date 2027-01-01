import { randomBytes, timingSafeEqual } from 'node:crypto';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { Prisma, type StarterRepo, type StarterTemplate } from '@prisma/client';
import ApiError from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/index.js';
import logger from '../utils/logger.js';
import type {
  GitHubConnectionSummary,
  GitHubSubmissionState,
  RepoSummary,
} from '../types/domain.js';
import * as githubIntegration from '../integrations/github.js';
import { decryptGitHubToken, encryptGitHubToken } from '../lib/crypto/github-token.js';
import { hashToken } from '../lib/crypto/token-hash.js';
import { trackOfTemplate } from '../ticket-templates/index.js';

const GITHUB_NOT_CONNECTED = 'GitHub is not connected. Connect GitHub to continue';
const BRANCH_CREATE_FAILED =
  'Could not create the ticket branch on GitHub, please try again';
const PR_READ_FAILED =
  'Could not read your pull request from GitHub, please try again';

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

const OAUTH_REJECTION_REASONS: Record<string, string> = {
  bad_verification_code: 'code_expired',
  incorrect_client_credentials: 'credentials_invalid',
  redirect_uri_mismatch: 'redirect_mismatch',
};

/**
 * The repositories stay with the GitHub account that made it, so another account could not open or
 * submit work there. The name can change, the ID cannot, so the ID decides when the names differ.
 */
const ownsStarterRepo = async (
  userId: string,
  identity: { accessToken: string; githubUserId: string; githubLogin: string },
): Promise<boolean> => {
  // Every repository of a user was made with the same account, so one is enough.
  const repo = await prisma.starterRepo.findFirst({ where: { userId } });
  if (!repo) return true;
  const owner = repo.fullName.split('/')[0]!;
  if (owner.toLowerCase() === identity.githubLogin.toLowerCase()) return true;
  const ownerId = await githubIntegration.getRepoOwnerId(repo.githubRepoId, identity.accessToken);
  return ownerId === identity.githubUserId;
};

const frontendOAuthRedirect = (status: 'connected' | 'error', reason?: string): string => {
  const url = new URL('/github', env.CLIENT_URL);
  url.searchParams.set('github', status);
  if (reason) url.searchParams.set('reason', reason);
  return url.toString();
};

/** Constant-time equality, so the browser-bound state leaks nothing through comparison timing. */
const sameState = (expected: string, received: string): boolean => {
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
};

export const createGitHubAuthorization = async (
  userId: string,
): Promise<{ authorizeUrl: string; state: string }> => {
  const state = randomBytes(32).toString('base64url');
  await prisma.gitHubOAuthState.create({
    data: {
      userId,
      stateHash: hashToken(state),
      expiresAt: new Date(Date.now() + OAUTH_STATE_TTL_MS),
    },
  });
  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  url.searchParams.set('redirect_uri', env.GITHUB_CALLBACK_URL);
  url.searchParams.set(
    'scope',
    env.GITHUB_REQUESTED_SCOPE
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .join(' '),
  );
  url.searchParams.set('state', state);
  return { authorizeUrl: url.toString(), state };
};

export const completeGitHubAuthorization = async (
  state: string | undefined,
  code: string | undefined,
  githubError: string | undefined,
  browserState: string | undefined,
): Promise<string> => {
  if (githubError === 'access_denied') return frontendOAuthRedirect('error', 'access_denied');
  if (!state || !code) return frontendOAuthRedirect('error', 'state_invalid');
  // The browser that finishes must be the one that started: it alone holds the connect cookie. A
  // forwarded authorize link carries the URL state but not the cookie, so it cannot bind the
  // finisher's GitHub to the initiator's account.
  if (!browserState || !sameState(browserState, state)) {
    return frontendOAuthRedirect('error', 'state_invalid');
  }
  const claimed = await prisma.gitHubOAuthState.updateMany({
    where: {
      stateHash: hashToken(state),
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: { usedAt: new Date() },
  });
  if (claimed.count !== 1) return frontendOAuthRedirect('error', 'state_invalid');

  try {
    const oauthState = await prisma.gitHubOAuthState.findUniqueOrThrow({
      where: { stateHash: hashToken(state) },
      select: { userId: true },
    });
    const identity = await githubIntegration.exchangeOAuthCode(code);
    if (!(await ownsStarterRepo(oauthState.userId, identity))) {
      return frontendOAuthRedirect('error', 'account_mismatch');
    }
    await prisma.gitHubConnection.upsert({
      where: { userId: oauthState.userId },
      create: {
        userId: oauthState.userId,
        githubUserId: identity.githubUserId,
        githubLogin: identity.githubLogin,
        accessTokenEncrypted: encryptGitHubToken(identity.accessToken),
        scope: identity.scope,
      },
      update: {
        githubUserId: identity.githubUserId,
        githubLogin: identity.githubLogin,
        accessTokenEncrypted: encryptGitHubToken(identity.accessToken),
        scope: identity.scope,
      },
    });
    return frontendOAuthRedirect('connected');
  } catch (error) {
    logger.error(
      {
        message: error instanceof Error ? error.message : 'unknown error',
        githubError: error instanceof githubIntegration.GitHubOAuthRejectedError ? error.githubError : undefined,
      },
      'GitHub OAuth callback failed',
    );
    if (error instanceof githubIntegration.GitHubOAuthRejectedError) {
      const reason = OAUTH_REJECTION_REASONS[error.githubError ?? ''];
      if (reason) return frontendOAuthRedirect('error', reason);
    }
    if (error instanceof ApiError && error.message.includes('scope')) {
      return frontendOAuthRedirect('error', 'scope_invalid');
    }
    return frontendOAuthRedirect('error', 'exchange_failed');
  }
};
export const assertGitHubConnected = async (userId: string): Promise<void> => {
  const connection = await prisma.gitHubConnection.findUnique({ where: { userId } });
  if (!connection) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, GITHUB_NOT_CONNECTED);
  }
};

const REPO_MISSING = 'Create your starter repository before requesting a ticket';

const REPO_SUMMARY = { fullName: true, starterTemplate: true, defaultBranch: true } as const;

/**
 * The repository for the next ticket. Without a track it is the one of the last ticket, so a user
 * stays on the same track until they choose another one.
 */
export const pickStarterRepo = async (
  userId: string,
  starterTemplate?: StarterTemplate,
): Promise<StarterRepo> => {
  const repos = await prisma.starterRepo.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
  });
  if (repos.length === 0) throw new ApiError(HTTP_STATUS.CONFLICT, REPO_MISSING);

  if (starterTemplate) {
    const repo = repos.find((r) => r.starterTemplate === starterTemplate);
    if (!repo) {
      throw new ApiError(HTTP_STATUS.CONFLICT, 'Create a repository for this track first');
    }
    return repo;
  }
  if (repos.length === 1) return repos[0]!;

  const last = await prisma.ticket.findFirst({
    where: { userId, starterRepoId: { not: null } },
    orderBy: { createdAt: 'desc' },
    select: { starterRepoId: true },
  });
  return repos.find((r) => r.id === last?.starterRepoId) ?? repos[0]!;
};

/**
 * The repository of one ticket. It is null when the user has no repository for its track.
 *
 * During a deploy the old server can still create tickets, and those do not name their repository.
 * Such a ticket gets it here, the first time somebody uses it.
 */
export const getTicketRepo = async (ticketId: string): Promise<RepoSummary | null> => {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: { userId: true, templateKey: true, starterRepo: { select: REPO_SUMMARY } },
  });
  if (!ticket) return null;
  if (ticket.starterRepo) return ticket.starterRepo;

  const starterTemplate = trackOfTemplate(ticket.templateKey);
  if (!starterTemplate) return null;
  const repo = await prisma.starterRepo.findUnique({
    where: { userId_starterTemplate: { userId: ticket.userId, starterTemplate } },
    select: { id: true, ...REPO_SUMMARY },
  });
  if (!repo) return null;

  await prisma.ticket.updateMany({
    where: { id: ticketId, starterRepoId: null },
    data: { starterRepoId: repo.id },
  });
  const { fullName, defaultBranch } = repo;
  return { fullName, starterTemplate, defaultBranch };
};

/**
 * Return connection status and the starter repos, the oldest first. `repo` is the first one, for
 * clients that know only one (EP-20 / Doc 8 getGitHubConnection).
 */
export const getGitHubConnection = async (
  userId: string,
): Promise<GitHubConnectionSummary> => {
  const [connection, repos] = await Promise.all([
    prisma.gitHubConnection.findUnique({
      where: { userId },
      select: { githubLogin: true },
    }),
    prisma.starterRepo.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: REPO_SUMMARY,
    }),
  ]);

  return {
    connected: connection !== null,
    githubLogin: connection?.githubLogin ?? null,
    repo: repos[0] ?? null,
    repos,
  };
};

/**
 * Disconnect GitHub (EP-21 / Doc 8 disconnectGitHub). Ask GitHub to cancel our access token first,
 * so a copy of it (for example from a database backup) stops working, then delete the local record.
 *
 * Revocation is best-effort: a GitHub failure, or a token we can no longer decrypt, must not block
 * disconnect. Either way the local record is deleted, so the end state is the same.
 */
export const disconnectGitHub = async (userId: string): Promise<void> => {
  const connection = await prisma.gitHubConnection.findUnique({
    where: { userId },
    select: { accessTokenEncrypted: true },
  });

  if (!connection) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'GitHub is not connected');
  }

  try {
    await githubIntegration.revokeOAuthToken(decryptGitHubToken(connection.accessTokenEncrypted));
  } catch (error) {
    logger.warn({ userId, err: error }, 'Could not revoke the GitHub token on disconnect');
  }

  await prisma.gitHubConnection.delete({ where: { userId } });
};

const TRACK_TAKEN = 'You already have a repository for this track';

/** A GitHub account cannot have two repositories with one name, so later ones say their track. */
const defaultRepoName = (starterTemplate: string, isFirst: boolean): string =>
  isFirst ? 'work-simulator' : `work-simulator-${starterTemplate.replace('_', '-')}`;

/** The repositories that this server creates right now, as `user:track`. */
const creating = new Set<string>();

/**
 * Create starter repository from template in user's GitHub account (EP-22 / Doc 8 createStarterRepo).
 * GitHub can need many seconds, so we do not hold a database connection or lock while we wait.
 * The unique index refuses a second repository that another server saves at the same moment.
 */
export const createStarterRepo = async (
  userId: string,
  starterTemplate: StarterTemplate | string,
  repoName?: string,
): Promise<RepoSummary> => {
  const key = `${userId}:${starterTemplate}`;
  if (creating.has(key)) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'Your repository for this track is already being created',
    );
  }
  creating.add(key);
  try {
    return await createRepoForTrack(userId, starterTemplate, repoName);
  } finally {
    creating.delete(key);
  }
};

const createRepoForTrack = async (
  userId: string,
  starterTemplate: StarterTemplate | string,
  repoName?: string,
): Promise<RepoSummary> => {
  const connection = await prisma.gitHubConnection.findUnique({
    where: { userId },
  });

  if (!connection) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'GitHub is not connected. Connect GitHub to continue',
    );
  }

  const existing = await prisma.starterRepo.findMany({
    where: { userId },
    select: { starterTemplate: true, fullName: true },
  });
  if (existing.some((repo) => repo.starterTemplate === starterTemplate)) {
    throw new ApiError(HTTP_STATUS.CONFLICT, TRACK_TAKEN);
  }
  // After a rename or delete on GitHub the old name is free there, but another track still uses it.
  const newName = repoName || defaultRepoName(starterTemplate, existing.length === 0);
  const newFullName = `${connection.githubLogin}/${newName}`.toLowerCase();
  if (existing.some((repo) => repo.fullName.toLowerCase() === newFullName)) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Another track already uses a repository named '${newName}'. Choose another name`,
    );
  }

  const accessToken = decryptGitHubToken(connection.accessTokenEncrypted);
  // The webhook must reach this API, not the frontend. The OAuth callback URL is
  // already configured as this API's public address, so reuse its origin.
  const webhookUrl = new URL('/api/v1/webhooks/github', env.GITHUB_CALLBACK_URL).toString();

  let repoResult;
  try {
    repoResult = await githubIntegration.createStarterRepository({
      starterTemplate,
      repoName: newName,
      accessToken,
      webhookUrl,
      webhookSecret: env.GITHUB_WEBHOOK_SECRET,
    });
  } catch (err: unknown) {
    if (err instanceof ApiError && err.statusCode === HTTP_STATUS.FORBIDDEN) {
      await prisma.gitHubConnection.delete({ where: { userId } }).catch(() => {});
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Your GitHub connection is no longer valid. Reconnect GitHub to continue',
      );
    }
    throw err;
  }

  try {
    const created = await prisma.starterRepo.create({
      data: {
        userId,
        starterTemplate: starterTemplate as StarterTemplate,
        githubRepoId: repoResult.githubRepoId,
        fullName: repoResult.fullName,
        defaultBranch: repoResult.defaultBranch,
      },
    });

    return {
      fullName: created.fullName,
      starterTemplate: created.starterTemplate,
      defaultBranch: created.defaultBranch,
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      logger.warn({ userId, unusedRepo: repoResult.fullName }, 'Second starter repo for one track');
      throw new ApiError(HTTP_STATUS.CONFLICT, TRACK_TAKEN);
    }
    logger.error({ err: error }, 'Failed to persist starter repo to database');
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      'GitHub could not create the repository, please try again',
    );
  }
};

/**
 * Create the ticket branch on one starter repo (Doc 8 createTicketBranch).
 * Looks up the connection; delegates the API call to integrations/github.
 */
export const createTicketBranch = async (
  userId: string,
  repo: Pick<StarterRepo, 'fullName' | 'defaultBranch'>,
  branchName: string,
): Promise<void> => {
  const connection = await prisma.gitHubConnection.findUnique({ where: { userId } });
  if (!connection) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, GITHUB_NOT_CONNECTED);
  }

  const [owner, repoName] = repo.fullName.split('/');
  if (!owner || !repoName) {
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, BRANCH_CREATE_FAILED);
  }

  try {
    const accessToken = decryptGitHubToken(connection.accessTokenEncrypted);
    await githubIntegration.createBranch({
      owner,
      repo: repoName,
      branchName,
      baseBranch: repo.defaultBranch,
      accessToken,
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof githubIntegration.GitHubTokenInvalidError) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Your GitHub connection is no longer valid. Reconnect GitHub to continue',
      );
    }
    if (err instanceof githubIntegration.GitHubRateLimitError) {
      throw new ApiError(HTTP_STATUS.BAD_GATEWAY, githubIntegration.GITHUB_RATE_LIMITED_MESSAGE);
    }
    if (err instanceof githubIntegration.GitHubProviderError) {
      logger.error({ err }, 'GitHub refused to create the ticket branch');
    }
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, BRANCH_CREATE_FAILED);
  }
};

/** CI state of a commit on the repository of a ticket. */
export const getCommitCiState = async (
  userId: string,
  ticketId: string,
  headSha: string,
): Promise<githubIntegration.CommitCiState> => {
  const connection = await prisma.gitHubConnection.findUnique({ where: { userId } });
  const repo = await getTicketRepo(ticketId);
  if (!connection || !repo) return { state: 'none' };

  const [owner, repoName] = repo.fullName.split('/');
  if (!owner || !repoName) return { state: 'none' };

  return githubIntegration.getCommitCiState({
    owner,
    repo: repoName,
    headSha,
    accessToken: decryptGitHubToken(connection.accessTokenEncrypted),
  });
};

const GITHUB_RECONNECT = 'Your GitHub connection is no longer valid. Reconnect GitHub to continue';
const GITHUB_ACCESS_DENIED =
  'GitHub did not let us read your repository. Check that it still exists and that WorkSim has access, then try again';

/**
 * Run a GitHub read on the repository of a ticket. Typed GitHub errors become messages the user can act on. All of
 * them can be tried again (502), except a revoked token: then the user must connect again (403).
 */
const readTicketRepo = async <T>(
  userId: string,
  ticketId: string,
  read: (access: {
    owner: string;
    repo: string;
    defaultBranch: string;
    accessToken: string;
  }) => Promise<T>,
): Promise<T> => {
  const connection = await prisma.gitHubConnection.findUnique({ where: { userId } });
  if (!connection) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, GITHUB_NOT_CONNECTED);
  }

  const repo = await getTicketRepo(ticketId);
  if (!repo) throw new ApiError(HTTP_STATUS.CONFLICT, REPO_MISSING);

  const [owner, repoName] = repo.fullName.split('/');
  if (!owner || !repoName) {
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, PR_READ_FAILED);
  }

  const accessToken = decryptGitHubToken(connection.accessTokenEncrypted);
  try {
    return await read({ owner, repo: repoName, defaultBranch: repo.defaultBranch, accessToken });
  } catch (err: unknown) {
    if (err instanceof ApiError) throw err;
    if (err instanceof githubIntegration.GitHubTokenInvalidError) {
      await prisma.gitHubConnection.delete({ where: { userId } }).catch(() => {});
      throw new ApiError(HTTP_STATUS.FORBIDDEN, GITHUB_RECONNECT);
    }
    if (err instanceof githubIntegration.GitHubRateLimitError) {
      logger.warn({ userId, retryAfterSeconds: err.retryAfterSeconds }, 'GitHub rate limit reached');
      throw new ApiError(HTTP_STATUS.BAD_GATEWAY, githubIntegration.GITHUB_RATE_LIMITED_MESSAGE);
    }
    if (err instanceof githubIntegration.GitHubAccessDeniedError) {
      throw new ApiError(HTTP_STATUS.BAD_GATEWAY, GITHUB_ACCESS_DENIED);
    }
    logger.error({ userId, err }, 'GitHub read failed');
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, PR_READ_FAILED);
  }
};

/**
 * Read branch/PR/diff for submitWork (Doc 8 getBranchSubmissionState).
 */
export const getBranchSubmissionState = (
  userId: string,
  ticketId: string,
  branchName: string,
): Promise<GitHubSubmissionState> =>
  readTicketRepo(userId, ticketId, async ({ owner, repo, defaultBranch, accessToken }) => {
    const pr = await githubIntegration.getPullRequestAndDiff({
      owner,
      repo,
      branchName,
      defaultBranch,
      accessToken,
    });
    return {
      fullName: `${owner}/${repo}`,
      branchName,
      defaultBranch,
      prNumber: pr.prNumber,
      prUrl: pr.prUrl,
      headSha: pr.headSha,
      diff: pr.diff,
    };
  });

/**
 * PR title, description, commits and, on attempt 2, what changed since attempt 1. The submission
 * saves the answer. A retry after failed CI reads it again (FR-86).
 */
export const getPullRequestEvidence = (
  userId: string,
  ticketId: string,
  input: { prNumber: number; headSha: string; previousHeadSha?: string },
): Promise<githubIntegration.PullRequestEvidence> =>
  readTicketRepo(userId, ticketId, ({ owner, repo, accessToken }) =>
    githubIntegration.getPullRequestEvidence({ owner, repo, accessToken, ...input }),
  );
