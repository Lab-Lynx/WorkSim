import { Prisma } from '@prisma/client';
import { getAllTicketTemplatesV2 } from '../../src/ticket-templates/index.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ApiError from '../../src/utils/ApiError.js';
import { HTTP_STATUS } from '../../src/constants/index.js';
import { encryptGitHubToken } from '../../src/lib/crypto/github-token.js';

const gitHubConnectionFindUnique = vi.fn();
const gitHubConnectionDelete = vi.fn();
const starterRepoFindMany = vi.fn();
const ticketFindUnique = vi.fn();
const ticketFindFirst = vi.fn();
const starterRepoCreate = vi.fn();
const starterRepoFindUnique = vi.fn();
const ticketUpdateMany = vi.fn();
const createBranch = vi.fn();
const createStarterRepository = vi.fn();
const getPullRequestAndDiff = vi.fn();
const getPullRequestEvidenceFromGitHub = vi.fn();
const revokeOAuthToken = vi.fn();

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    gitHubConnection: {
      findUnique: gitHubConnectionFindUnique,
      delete: gitHubConnectionDelete,
    },
    ticket: {
      findUnique: ticketFindUnique,
      findFirst: ticketFindFirst,
      updateMany: ticketUpdateMany,
    },
    starterRepo: {
      findUnique: starterRepoFindUnique,
      findMany: starterRepoFindMany,
      create: starterRepoCreate,
    },
  },
}));

vi.mock('../../src/integrations/github.js', () => {
  class GitHubProviderError extends Error {}
  class GitHubTokenInvalidError extends GitHubProviderError {}
  class GitHubRateLimitError extends GitHubProviderError {}
  class GitHubAccessDeniedError extends GitHubProviderError {}
  return {
    createBranch,
    createStarterRepository,
    getPullRequestAndDiff,
    getPullRequestEvidence: getPullRequestEvidenceFromGitHub,
    revokeOAuthToken,
    GitHubProviderError,
    GitHubTokenInvalidError,
    GitHubRateLimitError,
    GitHubAccessDeniedError,
    GITHUB_RATE_LIMITED_MESSAGE: 'GitHub is limiting requests right now',
  };
});

const githubIntegrationMock = await import('../../src/integrations/github.js');

const {
  assertGitHubConnected,
  pickStarterRepo,
  createTicketBranch,
  getTicketRepo,
  getGitHubConnection,
  disconnectGitHub,
  createStarterRepo,
  getBranchSubmissionState,
  getPullRequestEvidence,
} = await import('../../src/services/github.service.js');


const starterRepo = { fullName: 'ada/starter', defaultBranch: 'main' };

describe('github.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('assertGitHubConnected throws 403 when missing', async () => {
    gitHubConnectionFindUnique.mockResolvedValue(null);
    await expect(assertGitHubConnected('u1')).rejects.toMatchObject({
      statusCode: HTTP_STATUS.FORBIDDEN,
    });
  });

  describe('pickStarterRepo', () => {
    const react = { id: 'r1', starterTemplate: 'react' };
    const django = { id: 'r2', starterTemplate: 'django' };

    it('throws 409 when the user has no repository', async () => {
      starterRepoFindMany.mockResolvedValue([]);
      await expect(pickStarterRepo('u1')).rejects.toMatchObject({
        statusCode: HTTP_STATUS.CONFLICT,
        message: 'Create your starter repository before requesting a ticket',
      });
    });

    it('takes the repository of the chosen track', async () => {
      starterRepoFindMany.mockResolvedValue([react, django]);
      await expect(pickStarterRepo('u1', 'django')).resolves.toBe(django);
    });

    it('throws 409 when the chosen track has no repository', async () => {
      starterRepoFindMany.mockResolvedValue([react]);
      await expect(pickStarterRepo('u1', 'django')).rejects.toMatchObject({
        statusCode: HTTP_STATUS.CONFLICT,
        message: 'Create a repository for this track first',
      });
    });

    it('without a track, stays on the track of the last ticket', async () => {
      starterRepoFindMany.mockResolvedValue([react, django]);
      ticketFindFirst.mockResolvedValue({ starterRepoId: 'r2' });
      await expect(pickStarterRepo('u1')).resolves.toBe(django);
    });

    it('without a track and without tickets, takes the first repository', async () => {
      starterRepoFindMany.mockResolvedValue([react, django]);
      ticketFindFirst.mockResolvedValue(null);
      await expect(pickStarterRepo('u1')).resolves.toBe(react);
    });
  });

  it('createTicketBranch delegates to the integration', async () => {
    const encryptedToken = encryptGitHubToken('github-token');
    gitHubConnectionFindUnique.mockResolvedValue({
      accessTokenEncrypted: encryptedToken,
    });
    createBranch.mockResolvedValue(undefined);

    await createTicketBranch('u1', starterRepo, 'ticket/x');

    expect(createBranch).toHaveBeenCalledWith({
      owner: 'ada',
      repo: 'starter',
      branchName: 'ticket/x',
      baseBranch: 'main',
      accessToken: 'github-token',
    });
  });

  it('createTicketBranch maps unknown errors to 502', async () => {
    const encryptedToken = encryptGitHubToken('github-token');
    gitHubConnectionFindUnique.mockResolvedValue({
      accessTokenEncrypted: encryptedToken,
    });
    createBranch.mockRejectedValue(new Error('network'));

    await expect(createTicketBranch('u1', starterRepo, 'ticket/x')).rejects.toBeInstanceOf(
      ApiError,
    );
    await expect(createTicketBranch('u1', starterRepo, 'ticket/x')).rejects.toMatchObject({
      statusCode: HTTP_STATUS.BAD_GATEWAY,
    });
  });

  it('createTicketBranch gives a clear 502 without the raw GitHub text', async () => {
    gitHubConnectionFindUnique.mockResolvedValue({
      accessTokenEncrypted: encryptGitHubToken('github-token'),
    });
    createBranch.mockRejectedValue(
      new githubIntegrationMock.GitHubProviderError('GitHub returned 404: Not Found'),
    );

    await expect(createTicketBranch('u1', starterRepo, 'ticket/x')).rejects.toMatchObject({
      statusCode: HTTP_STATUS.BAD_GATEWAY,
      message: 'Could not create the ticket branch on GitHub, please try again',
    });
  });

  it('createTicketBranch maps an invalid GitHub token to 403', async () => {
    gitHubConnectionFindUnique.mockResolvedValue({
      accessTokenEncrypted: encryptGitHubToken('github-token'),
    });
    createBranch.mockRejectedValue(new githubIntegrationMock.GitHubTokenInvalidError());

    await expect(createTicketBranch('u1', starterRepo, 'ticket/x')).rejects.toMatchObject({
      statusCode: HTTP_STATUS.FORBIDDEN,
    });
  });

  describe('getTicketRepo', () => {
    const saved = { ...starterRepo, starterTemplate: 'django' };
    const noRepo = { userId: 'u1', templateKey: 'django-', starterRepo: null };

    it('gives the repository of the ticket', async () => {
      ticketFindUnique.mockResolvedValue({ ...noRepo, starterRepo: saved });
      await expect(getTicketRepo('t1')).resolves.toEqual(saved);
      expect(ticketUpdateMany).not.toHaveBeenCalled();
    });

    it('attaches the repository of the same track to a ticket without one', async () => {
      const template = getAllTicketTemplatesV2().find((t) => t.stack === 'django')!;
      ticketFindUnique.mockResolvedValue({ ...noRepo, templateKey: template.key });
      starterRepoFindUnique.mockResolvedValue({ id: 'r2', ...saved });

      await expect(getTicketRepo('t1')).resolves.toEqual(saved);

      expect(starterRepoFindUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId_starterTemplate: { userId: 'u1', starterTemplate: 'django' } },
        }),
      );
      expect(ticketUpdateMany).toHaveBeenCalledWith({
        where: { id: 't1', starterRepoId: null },
        data: { starterRepoId: 'r2' },
      });
    });

    it('gives null for an unknown template', async () => {
      ticketFindUnique.mockResolvedValue({ ...noRepo, templateKey: 'gone' });
      await expect(getTicketRepo('t1')).resolves.toBeNull();
      expect(starterRepoFindUnique).not.toHaveBeenCalled();
    });
  });

  describe('getGitHubConnection', () => {
    it('returns connected: false and null repo if no connection exists', async () => {
      gitHubConnectionFindUnique.mockResolvedValue(null);
      starterRepoFindMany.mockResolvedValue([]);

      const result = await getGitHubConnection('u1');
      expect(result).toEqual({
        connected: false,
        githubLogin: null,
        repo: null,
        repos: [],
      });
    });

    it('returns every repository, and the oldest one as repo', async () => {
      const react = { fullName: 'octocat/a', starterTemplate: 'react', defaultBranch: 'main' };
      const django = { fullName: 'octocat/b', starterTemplate: 'django', defaultBranch: 'main' };
      gitHubConnectionFindUnique.mockResolvedValue({ githubLogin: 'octocat' });
      starterRepoFindMany.mockResolvedValue([react, django]);

      await expect(getGitHubConnection('u1')).resolves.toEqual({
        connected: true,
        githubLogin: 'octocat',
        repo: react,
        repos: [react, django],
      });
      expect(starterRepoFindMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { createdAt: 'asc' } }),
      );
    });
  });

  describe('disconnectGitHub', () => {
    it('throws 404 if connection does not exist', async () => {
      gitHubConnectionFindUnique.mockResolvedValue(null);

      await expect(disconnectGitHub('u1')).rejects.toMatchObject({
        statusCode: HTTP_STATUS.NOT_FOUND,
      });
      expect(revokeOAuthToken).not.toHaveBeenCalled();
    });

    it('revokes the token at GitHub, then deletes the local record', async () => {
      gitHubConnectionFindUnique.mockResolvedValue({
        accessTokenEncrypted: encryptGitHubToken('gho_live_token'),
      });
      revokeOAuthToken.mockResolvedValue(undefined);
      gitHubConnectionDelete.mockResolvedValue({ id: 'conn-1' });

      await disconnectGitHub('u1');

      // The decrypted token reaches GitHub so the copy stops working.
      expect(revokeOAuthToken).toHaveBeenCalledWith('gho_live_token');
      expect(gitHubConnectionDelete).toHaveBeenCalledWith({ where: { userId: 'u1' } });
    });

    it('still deletes the local record when revocation fails', async () => {
      gitHubConnectionFindUnique.mockResolvedValue({
        accessTokenEncrypted: encryptGitHubToken('gho_live_token'),
      });
      revokeOAuthToken.mockRejectedValue(new Error('github down'));
      gitHubConnectionDelete.mockResolvedValue({ id: 'conn-1' });

      await expect(disconnectGitHub('u1')).resolves.toBeUndefined();
      expect(gitHubConnectionDelete).toHaveBeenCalledWith({ where: { userId: 'u1' } });
    });
  });

  describe('createStarterRepo', () => {
    it('throws 403 if GitHub is not connected', async () => {
      gitHubConnectionFindUnique.mockResolvedValue(null);

      await expect(createStarterRepo('u1', 'react')).rejects.toMatchObject({
        statusCode: HTTP_STATUS.FORBIDDEN,
      });
    });

    it('throws 409 when this track already has a repository, and asks GitHub for nothing', async () => {
      gitHubConnectionFindUnique.mockResolvedValue({
        accessTokenEncrypted: encryptGitHubToken('token'),
      });
      starterRepoFindMany.mockResolvedValue([{ starterTemplate: 'react', fullName: 'a/first' }]);

      await expect(createStarterRepo('u1', 'react')).rejects.toMatchObject({
        statusCode: HTTP_STATUS.CONFLICT,
        message: 'You already have a repository for this track',
      });
      expect(createStarterRepository).not.toHaveBeenCalled();
    });

    it('a second request while the first one runs gets 409, and a later one can try again', async () => {
      gitHubConnectionFindUnique.mockResolvedValue({
        accessTokenEncrypted: encryptGitHubToken('token'),
      });
      starterRepoFindMany.mockResolvedValue([]);
      createStarterRepository.mockRejectedValue(new ApiError(502, 'down'));

      const first = createStarterRepo('u1', 'react');
      await expect(createStarterRepo('u1', 'react')).rejects.toMatchObject({
        statusCode: HTTP_STATUS.CONFLICT,
        message: 'Your repository for this track is already being created',
      });
      await expect(first).rejects.toMatchObject({ statusCode: 502 });
      await expect(createStarterRepo('u1', 'react')).rejects.toMatchObject({ statusCode: 502 });
    });

    it('throws 409 when another server saved the repository first', async () => {
      gitHubConnectionFindUnique.mockResolvedValue({
        accessTokenEncrypted: encryptGitHubToken('token'),
      });
      starterRepoFindMany.mockResolvedValue([]);
      createStarterRepository.mockResolvedValue({ githubRepoId: '1', fullName: 'a/b', defaultBranch: 'main' });
      starterRepoCreate.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: '7' }),
      );
      await expect(createStarterRepo('u1', 'react')).rejects.toMatchObject({
        statusCode: HTTP_STATUS.CONFLICT,
        message: 'You already have a repository for this track',
      });
    });

    it('throws 409 when another track already uses that repository name', async () => {
      gitHubConnectionFindUnique.mockResolvedValue({
        githubLogin: 'ada',
        accessTokenEncrypted: encryptGitHubToken('token'),
      });
      starterRepoFindMany.mockResolvedValue([{ starterTemplate: 'react', fullName: 'Ada/app' }]);
      await expect(createStarterRepo('u1', 'django', 'App')).rejects.toMatchObject({
        statusCode: HTTP_STATUS.CONFLICT,
        message: "Another track already uses a repository named 'App'. Choose another name",
      });
      expect(createStarterRepository).not.toHaveBeenCalled();
    });

    it.each([
      [[], undefined, 'work-simulator'],
      [[{ starterTemplate: 'react', fullName: 'a/first' }], undefined, 'work-simulator-node-express'],
      [[{ starterTemplate: 'react', fullName: 'a/first' }], 'my-api', 'my-api'],
    ])('picks a free name for the repository %#', async (existing, given, expected) => {
      gitHubConnectionFindUnique.mockResolvedValue({
        accessTokenEncrypted: encryptGitHubToken('token'),
      });
      starterRepoFindMany.mockResolvedValue(existing);
      createStarterRepository.mockResolvedValue({ githubRepoId: '1', fullName: 'a/b', defaultBranch: 'main' });
      starterRepoCreate.mockResolvedValue({ fullName: 'a/b' });

      await createStarterRepo('u1', 'node_express', given);
      expect(createStarterRepository).toHaveBeenCalledWith(
        expect.objectContaining({ repoName: expected, starterTemplate: 'node_express' }),
      );
    });

    it('creates repository and persists starterRepo record without subscription', async () => {
      gitHubConnectionFindUnique.mockResolvedValue({
        accessTokenEncrypted: encryptGitHubToken('token'),
      });
      starterRepoFindMany.mockResolvedValue([]);
      createStarterRepository.mockResolvedValue({
        githubRepoId: '12345',
        fullName: 'octocat/work-simulator',
        defaultBranch: 'main',
      });
      starterRepoCreate.mockResolvedValue({
        fullName: 'octocat/work-simulator',
        starterTemplate: 'react',
        defaultBranch: 'main',
      });

      const repo = await createStarterRepo('u1', 'react', 'work-simulator');

      expect(createStarterRepository).toHaveBeenCalled();
      expect(starterRepoCreate).toHaveBeenCalledWith({
        data: {
          userId: 'u1',
          starterTemplate: 'react',
          githubRepoId: '12345',
          fullName: 'octocat/work-simulator',
          defaultBranch: 'main',
        },
      });
      expect(repo).toEqual({
        fullName: 'octocat/work-simulator',
        starterTemplate: 'react',
        defaultBranch: 'main',
      });
    });
  });

  describe('getBranchSubmissionState', () => {
    it('throws 403 if GitHub is not connected', async () => {
      gitHubConnectionFindUnique.mockResolvedValue(null);

      await expect(getBranchSubmissionState('u1', 't1', 'ticket/react-1')).rejects.toMatchObject({
        statusCode: HTTP_STATUS.FORBIDDEN,
      });
    });

    it('throws 409 if starter repo does not exist', async () => {
      gitHubConnectionFindUnique.mockResolvedValue({
        accessTokenEncrypted: encryptGitHubToken('token'),
      });
      ticketFindUnique.mockResolvedValue({ starterRepo: null });

      await expect(getBranchSubmissionState('u1', 't1', 'ticket/react-1')).rejects.toMatchObject({
        statusCode: HTTP_STATUS.CONFLICT,
      });
    });

    it('returns full submission state when PR and diff are found', async () => {
      gitHubConnectionFindUnique.mockResolvedValue({
        accessTokenEncrypted: encryptGitHubToken('token'),
      });
      ticketFindUnique.mockResolvedValue({ starterRepo: {
        fullName: 'octocat/work-simulator',
        defaultBranch: 'main',
      } });
      getPullRequestAndDiff.mockResolvedValue({
        prNumber: 42,
        prUrl: 'https://github.com/octocat/work-simulator/pull/42',
        headSha: 'abc1234',
        diff: 'simulated diff',
      });

      const state = await getBranchSubmissionState('u1', 't1', 'ticket/react-1');

      expect(getPullRequestAndDiff).toHaveBeenCalledWith({
        owner: 'octocat',
        repo: 'work-simulator',
        branchName: 'ticket/react-1',
        defaultBranch: 'main',
        accessToken: 'token',
      });
      expect(state).toEqual({
        fullName: 'octocat/work-simulator',
        branchName: 'ticket/react-1',
        defaultBranch: 'main',
        prNumber: 42,
        prUrl: 'https://github.com/octocat/work-simulator/pull/42',
        headSha: 'abc1234',
        diff: 'simulated diff',
      });
    });
  });

  describe('getPullRequestEvidence and GitHub error states (WP-15)', () => {
    const input = { prNumber: 42, headSha: 'new', previousHeadSha: 'old' };

    beforeEach(() => {
      gitHubConnectionDelete.mockReset().mockResolvedValue({});
      gitHubConnectionFindUnique.mockResolvedValue({
        accessTokenEncrypted: encryptGitHubToken('token'),
      });
      ticketFindUnique.mockResolvedValue({ starterRepo: { fullName: 'octocat/work-simulator', defaultBranch: 'main' } });
    });

    it('reads the evidence from the repository of the ticket', async () => {
      const evidence = { title: 't', description: 'd', commits: [], attemptDiff: 'x' };
      getPullRequestEvidenceFromGitHub.mockResolvedValue(evidence);
      await expect(getPullRequestEvidence('u1', 't1', input)).resolves.toEqual(evidence);
      expect(getPullRequestEvidenceFromGitHub).toHaveBeenCalledWith({
        owner: 'octocat',
        repo: 'work-simulator',
        accessToken: 'token',
        ...input,
      });
    });

    const { GitHubProviderError, GitHubTokenInvalidError, GitHubRateLimitError, GitHubAccessDeniedError } =
      githubIntegrationMock as unknown as Record<string, new (message: string) => Error>;

    it.each([
      ['a rate limit', GitHubRateLimitError!, 502, /limiting requests/],
      ['no access', GitHubAccessDeniedError!, 502, /did not let us read/],
      ['another failure', GitHubProviderError!, 502, /Could not read your pull request/],
      ['a revoked token', GitHubTokenInvalidError!, 403, /Reconnect GitHub/],
    ])('%s gives a clear message without the raw one', async (_name, ErrorType, statusCode, message) => {
      for (const [mock, call] of [
        [getPullRequestEvidenceFromGitHub, () => getPullRequestEvidence('u1', 't1', input)],
        [getPullRequestAndDiff, () => getBranchSubmissionState('u1', 't1', 'ticket/x')],
      ] as const) {
        mock.mockRejectedValue(new ErrorType('RAW GITHUB TEXT'));
        const error = (await call().catch((e: unknown) => e)) as ApiError;
        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({ statusCode, message: expect.stringMatching(message) });
        expect(error.message).not.toContain('RAW');
      }
      expect(gitHubConnectionDelete).toHaveBeenCalledTimes(statusCode === 403 ? 2 : 0);
    });

    it('a rate limit while creating the ticket branch gives the same clear message', async () => {
      createBranch.mockRejectedValue(new GitHubRateLimitError!('RAW GITHUB TEXT'));
      const error = (await createTicketBranch('u1', starterRepo, 'ticket/x').catch((e: unknown) => e)) as ApiError;
      expect(error).toMatchObject({ statusCode: 502, message: expect.stringMatching(/limiting requests/) });
      expect(error.message).not.toContain('RAW');
    });

    it('keeps a message that is already meant for the user', async () => {
      getPullRequestAndDiff.mockRejectedValue(new ApiError(400, 'No open pull request found'));
      await expect(getBranchSubmissionState('u1', 't1', 'ticket/x')).rejects.toMatchObject({ statusCode: 400 });
    });
  });
});
