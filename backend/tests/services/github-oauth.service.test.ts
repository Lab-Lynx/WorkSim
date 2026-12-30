import { beforeEach, describe, expect, it, vi } from 'vitest';
import { encryptGitHubToken } from '../../src/lib/crypto/github-token.js';

const stateCreate = vi.fn();
const stateUpdateMany = vi.fn();
const stateFindUniqueOrThrow = vi.fn();
const connectionUpsert = vi.fn();
const exchangeOAuthCode = vi.fn();
const starterRepoFindFirst = vi.fn();
const getRepoOwnerId = vi.fn();

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    gitHubOAuthState: {
      create: stateCreate,
      updateMany: stateUpdateMany,
      findUniqueOrThrow: stateFindUniqueOrThrow,
    },
    gitHubConnection: { upsert: connectionUpsert },
    starterRepo: { findFirst: starterRepoFindFirst },
  },
}));
vi.mock('../../src/integrations/github.js', async () => {
  const { default: ApiError } = await import('../../src/utils/ApiError.js');
  class GitHubOAuthRejectedError extends ApiError {
    constructor(readonly githubError: string | undefined) {
      super(502, 'Could not connect to GitHub');
    }
  }
  return { exchangeOAuthCode, getRepoOwnerId, createBranch: vi.fn(), GitHubOAuthRejectedError };
});

const { createGitHubAuthorization, completeGitHubAuthorization } = await import(
  '../../src/services/github.service.js'
);

describe('github OAuth service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stateCreate.mockResolvedValue({});
    stateUpdateMany.mockResolvedValue({ count: 1 });
    stateFindUniqueOrThrow.mockResolvedValue({ userId: 'user-1' });
    connectionUpsert.mockResolvedValue({});
    starterRepoFindFirst.mockResolvedValue(null);
  });

  it('says when the user pressed Cancel on GitHub', async () => {
    await expect(
      completeGitHubAuthorization('state', undefined, 'access_denied', 'state'),
    ).resolves.toContain('reason=access_denied');
    await expect(
      completeGitHubAuthorization('state', undefined, '<raw>', 'state'),
    ).resolves.toContain('reason=state_invalid');
    expect(connectionUpsert).not.toHaveBeenCalled();
  });

  describe('browser binding (same browser must finish the connect)', () => {
    beforeEach(() => {
      exchangeOAuthCode.mockResolvedValue({
        accessToken: 'gho_secret',
        scope: 'repo',
        githubUserId: '123',
        githubLogin: 'octocat',
      });
    });

    it('refuses a finisher whose browser never started the flow', async () => {
      await expect(
        completeGitHubAuthorization('state', 'code', undefined, undefined),
      ).resolves.toContain('reason=state_invalid');
      expect(stateUpdateMany).not.toHaveBeenCalled();
      expect(exchangeOAuthCode).not.toHaveBeenCalled();
      expect(connectionUpsert).not.toHaveBeenCalled();
    });

    it('refuses when the browser cookie does not match the authorize state', async () => {
      await expect(
        completeGitHubAuthorization('state', 'code', undefined, 'another-browsers-state'),
      ).resolves.toContain('reason=state_invalid');
      expect(stateUpdateMany).not.toHaveBeenCalled();
      expect(exchangeOAuthCode).not.toHaveBeenCalled();
      expect(connectionUpsert).not.toHaveBeenCalled();
    });

    it('attaches the connection when the browser binding matches', async () => {
      await expect(
        completeGitHubAuthorization('state', 'code', undefined, 'state'),
      ).resolves.toContain('github=connected');
      expect(connectionUpsert).toHaveBeenCalled();
    });
  });

  describe('when the user already has a starter repository', () => {
    beforeEach(() => {
      starterRepoFindFirst.mockResolvedValue({ fullName: 'OctoCat/starter', githubRepoId: '55' });
      exchangeOAuthCode.mockResolvedValue({
        accessToken: 'gho_secret',
        scope: 'repo',
        githubUserId: '123',
        githubLogin: 'octocat',
      });
    });

    it('accepts the owner of the repository without another call to GitHub', async () => {
      await expect(completeGitHubAuthorization('state', 'code', undefined, 'state')).resolves.toContain('github=connected');
      expect(getRepoOwnerId).not.toHaveBeenCalled();
    });

    it('accepts the owner after they changed their GitHub name', async () => {
      starterRepoFindFirst.mockResolvedValue({ fullName: 'old-name/starter', githubRepoId: '55' });
      getRepoOwnerId.mockResolvedValue('123');
      await expect(completeGitHubAuthorization('state', 'code', undefined, 'state')).resolves.toContain('github=connected');
      expect(getRepoOwnerId).toHaveBeenCalledWith('55', 'gho_secret');
    });

    it.each(['999', null])('refuses another account and saves nothing (owner %s)', async (owner) => {
      starterRepoFindFirst.mockResolvedValue({ fullName: 'ada/starter', githubRepoId: '55' });
      getRepoOwnerId.mockResolvedValue(owner);
      await expect(completeGitHubAuthorization('state', 'code', undefined, 'state')).resolves.toContain('reason=account_mismatch');
      expect(connectionUpsert).not.toHaveBeenCalled();
    });
  });

  it('creates a state-bound authorization URL without exposing the stored hash', async () => {
    const { authorizeUrl, state } = await createGitHubAuthorization('user-1');
    const parsed = new URL(authorizeUrl);

    expect(parsed.origin).toBe('https://github.com');
    expect(parsed.pathname).toBe('/login/oauth/authorize');
    expect(parsed.searchParams.get('state')).toBe(state);
    expect(parsed.searchParams.get('state')).toHaveLength(43);
    expect(stateCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-1',
          stateHash: expect.not.stringMatching(state),
        }),
      }),
    );
  });

  it('soft-fails missing or replayed state without exchanging a code', async () => {
    await expect(completeGitHubAuthorization(undefined, 'code', undefined, 'state')).resolves.toContain(
      'github=error',
    );
    stateUpdateMany.mockResolvedValue({ count: 0 });
    await expect(completeGitHubAuthorization('replayed', 'code', undefined, 'replayed')).resolves.toContain(
      'reason=state_invalid',
    );
    expect(exchangeOAuthCode).not.toHaveBeenCalled();
  });

  it.each([
    ['bad_verification_code', 'code_expired'],
    ['incorrect_client_credentials', 'credentials_invalid'],
    ['redirect_uri_mismatch', 'redirect_mismatch'],
    ['something_else', 'exchange_failed'],
  ])('maps the GitHub rejection %s to reason=%s', async (githubError, reason) => {
    const { GitHubOAuthRejectedError } = await import('../../src/integrations/github.js');
    exchangeOAuthCode.mockRejectedValue(new GitHubOAuthRejectedError(githubError));

    await expect(completeGitHubAuthorization('state', 'code', undefined, 'state')).resolves.toContain(
      `reason=${reason}`,
    );
  });

  it('exchanges the code and stores the encrypted GitHub connection', async () => {
    exchangeOAuthCode.mockResolvedValue({
      accessToken: 'gho_secret',
      scope: 'write:repo_hook',
      githubUserId: '123',
      githubLogin: 'octocat',
    });

    await expect(completeGitHubAuthorization('state', 'code', undefined, 'state')).resolves.toContain(
      'github=connected',
    );
    expect(connectionUpsert).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      create: expect.objectContaining({
        userId: 'user-1',
        githubUserId: '123',
        githubLogin: 'octocat',
        scope: 'write:repo_hook',
        accessTokenEncrypted: expect.not.stringContaining('gho_secret'),
      }),
      update: expect.objectContaining({
        accessTokenEncrypted: expect.not.stringContaining('gho_secret'),
      }),
    });
    expect(encryptGitHubToken('gho_secret')).not.toBe(
      connectionUpsert.mock.calls[0][0].create.accessTokenEncrypted,
    );
  });
});
