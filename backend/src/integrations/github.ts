import ApiError from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/index.js';
import { env } from '../config/env.js';
import logger from '../utils/logger.js';
import { MAX_COMMITS_COUNT } from '../lib/ai/untrusted-text.js';

interface GitHubTokenResponse {
  access_token?: string;
  scope?: string;
  error?: string;
}

interface GitHubUserResponse {
  id?: number;
  login?: string;
}

const GITHUB_API_HEADERS = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'WorkSim',
};

// The OAuth token endpoint only answers in JSON when Accept is exactly application/json;
// any other value returns a form-encoded body that cannot be parsed as JSON.
const GITHUB_OAUTH_TOKEN_HEADERS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
  'User-Agent': 'WorkSim',
};

export class GitHubProviderError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'GitHubProviderError';
  }
}

export class GitHubTokenInvalidError extends GitHubProviderError {
  constructor() {
    super('GitHub token is invalid or revoked');
    this.name = 'GitHubTokenInvalidError';
  }
}

export const GITHUB_RATE_LIMITED_MESSAGE =
  'GitHub is limiting requests right now. Wait a few minutes and try again';

/** GitHub asks us to wait: its request limit for this user is reached. */
export class GitHubRateLimitError extends GitHubProviderError {
  constructor(readonly retryAfterSeconds: number | null) {
    super('GitHub rate limit reached');
    this.name = 'GitHubRateLimitError';
  }
}

/** GitHub refuses the request, for example because an organization blocks the OAuth App. */
export class GitHubAccessDeniedError extends GitHubProviderError {
  constructor(readonly status: number) {
    super('GitHub denied access');
    this.name = 'GitHubAccessDeniedError';
  }
}

export class GitHubOAuthRejectedError extends ApiError {
  constructor(readonly githubError: string | undefined) {
    super(HTTP_STATUS.BAD_GATEWAY, 'Could not connect to GitHub');
    this.name = 'GitHubOAuthRejectedError';
  }
}

export interface GitHubOAuthIdentity {
  accessToken: string;
  scope: string;
  githubUserId: string;
  githubLogin: string;
}

export const exchangeOAuthCode = async (code: string): Promise<GitHubOAuthIdentity> => {
  let tokenResponse: Response;
  try {
    tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: GITHUB_OAUTH_TOKEN_HEADERS,
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: env.GITHUB_CALLBACK_URL,
      }),
    });
  } catch {
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, 'Could not connect to GitHub');
  }

  let tokenPayload: GitHubTokenResponse;
  try {
    tokenPayload = (await tokenResponse.json()) as GitHubTokenResponse;
  } catch {
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, 'Invalid response from GitHub');
  }

  if (!tokenResponse.ok || !tokenPayload.access_token) {
    logger.warn({ reason: tokenPayload.error }, 'GitHub OAuth token exchange rejected');
    throw new GitHubOAuthRejectedError(tokenPayload.error);
  }

  const returnedScopeList = (tokenPayload.scope ?? '')
    .split(',')
    .map((scope) => scope.trim())
    .filter(Boolean);
  const requestedScopeList = (process.env.GITHUB_REQUESTED_SCOPE ?? env.GITHUB_REQUESTED_SCOPE)
    .split(',')
    .map((scope) => scope.trim())
    .filter(Boolean);

  const returnedSet = new Set(returnedScopeList);
  const hasAllRequired = requestedScopeList.every(
    (req) => returnedSet.has(req) || (req === 'write:repo_hook' && returnedSet.has('repo')),
  );
  const hasUnexpected = returnedScopeList.some((ret) => !requestedScopeList.includes(ret));

  const returnedScopes = returnedScopeList.slice().sort().join(',');

  if (!hasAllRequired || hasUnexpected) {
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, 'GitHub returned an invalid permission scope');
  }

  let userResponse: Response;
  try {
    userResponse = await fetch('https://api.github.com/user', {
      headers: { ...GITHUB_API_HEADERS, Authorization: `Bearer ${tokenPayload.access_token}` },
    });
  } catch {
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, 'Could not connect to GitHub');
  }

  let userPayload: GitHubUserResponse;
  try {
    userPayload = (await userResponse.json()) as GitHubUserResponse;
  } catch {
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, 'Invalid response from GitHub');
  }

  if (!userResponse.ok || typeof userPayload.id !== 'number' || typeof userPayload.login !== 'string') {
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, 'Could not read your GitHub identity');
  }

  return {
    accessToken: tokenPayload.access_token,
    scope: returnedScopes,
    githubUserId: String(userPayload.id),
    githubLogin: userPayload.login,
  };
};

export async function createBranch(input: {
  owner: string;
  repo: string;
  branchName: string;
  baseBranch: string;
  accessToken: string;
}): Promise<void> {
  if (!input.accessToken || process.env.NODE_ENV === 'test') return;

  const maxAttempts = 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const refRes = await fetch(
        `https://api.github.com/repos/${input.owner}/${input.repo}/git/ref/heads/${input.baseBranch}`,
        {
          headers: {
            Authorization: `Bearer ${input.accessToken}`,
            Accept: 'application/vnd.github.v3+json',
            'User-Agent': 'WorkSim',
          },
        },
      );

      if (refRes.status === 401) {
        throw new GitHubTokenInvalidError();
      }

      const refData = (await refRes.json().catch(() => null)) as {
        object?: { sha?: string };
      } | null;

      if (!refRes.ok || !refData?.object?.sha) {
        const rateLimit = readRateLimit(refRes, JSON.stringify(refData));
        if (rateLimit) throw rateLimit;
        const detail = describeGitHubFailure(refRes.status, refData);
        logger.error(
          { status: refRes.status, repo: `${input.owner}/${input.repo}`, base: input.baseBranch },
          'GitHub base branch lookup failed',
        );
        throw new GitHubProviderError(
          `Failed to read branch '${input.baseBranch}' of ${input.owner}/${input.repo}${detail}`,
        );
      }

      const createRes = await fetch(
        `https://api.github.com/repos/${input.owner}/${input.repo}/git/refs`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${input.accessToken}`,
            Accept: 'application/vnd.github.v3+json',
            'Content-Type': 'application/json',
            'User-Agent': 'WorkSim',
          },
          body: JSON.stringify({
            ref: `refs/heads/${input.branchName}`,
            sha: refData.object.sha,
          }),
        },
      );

      if (createRes.status === 401) {
        throw new GitHubTokenInvalidError();
      }

      if (createRes.ok) {
        return;
      }

      if (createRes.status === 422 && attempt < maxAttempts) {
        logger.info(
          { attempt, repo: `${input.owner}/${input.repo}` },
          'GitHub 422 on branch creation, retrying...',
        );
        await new Promise((resolve) => setTimeout(resolve, 1000));
        continue;
      }

      const body = (await createRes.json().catch(() => null)) as { message?: string } | null;
      const rateLimit = readRateLimit(createRes, JSON.stringify(body));
      if (rateLimit) throw rateLimit;
      const detail = describeGitHubFailure(createRes.status, body);
      logger.error(
        { status: createRes.status, repo: `${input.owner}/${input.repo}`, branch: input.branchName },
        'GitHub ticket branch creation failed',
      );
      throw new GitHubProviderError(`Failed to create ticket branch${detail}`);
    } catch (err) {
      if (err instanceof GitHubProviderError) throw err;
      throw new GitHubProviderError('Failed to create ticket branch', err);
    }
  }
}

function describeGitHubFailure(status: number, body: unknown): string {
  const message =
    body && typeof body === 'object' && 'message' in body
      ? String((body as { message?: unknown }).message ?? '')
      : '';
  return message ? ` (${status}: ${message})` : ` (${status})`;
}

/** GitHub reports a rate limit as 429, or as 403 with one of these signs. */
const readRateLimit = (response: Response, body: string): GitHubRateLimitError | null => {
  const header = (name: string) => response.headers?.get(name) ?? null;
  const limited =
    response.status === 429 ||
    (response.status === 403 &&
      (header('x-ratelimit-remaining') === '0' ||
        header('retry-after') !== null ||
        /rate limit/i.test(body)));
  if (!limited) return null;

  const retryAfter = Number(header('retry-after') ?? Number.NaN);
  const resetAt = Number(header('x-ratelimit-reset') ?? Number.NaN);
  if (Number.isFinite(retryAfter)) return new GitHubRateLimitError(retryAfter);
  if (Number.isFinite(resetAt)) {
    return new GitHubRateLimitError(Math.max(0, Math.ceil(resetAt - Date.now() / 1000)));
  }
  return new GitHubRateLimitError(null);
};

const READ_TIMEOUT_MS = 15_000;

/**
 * GET from the GitHub API. Every failure becomes a typed error. The message from GitHub goes to
 * the log only, so it can never reach the user.
 */
const githubGet = async (
  path: string,
  accessToken: string,
  accept: string = GITHUB_API_HEADERS.Accept,
): Promise<Response> => {
  let response: Response;
  try {
    response = await fetch(`https://api.github.com${path}`, {
      headers: { ...GITHUB_API_HEADERS, Accept: accept, Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    });
  } catch (error) {
    throw new GitHubProviderError('GitHub did not answer', error);
  }
  if (response.ok) return response;

  if (response.status === 401) throw new GitHubTokenInvalidError();
  const body = (await response.text().catch(() => '')).slice(0, 500);
  logger.warn({ status: response.status, path, body }, 'GitHub refused a read');
  const rateLimit = readRateLimit(response, body);
  if (rateLimit) throw rateLimit;
  if ([403, 404, 451].includes(response.status)) throw new GitHubAccessDeniedError(response.status);
  throw new GitHubProviderError(`GitHub answered with ${response.status}`);
};

const readJson = async <T>(response: Response): Promise<T> => {
  try {
    return (await response.json()) as T;
  } catch (error) {
    throw new GitHubProviderError('GitHub sent an answer that is not JSON', error);
  }
};

const readText = async (response: Response): Promise<string> => {
  try {
    return await response.text();
  } catch (error) {
    throw new GitHubProviderError('GitHub stopped in the middle of an answer', error);
  }
};

// The browser waits 60 seconds for a new repository. These add up to less than that.
const GENERATE_TIMEOUT_MS = 25_000;
const BRANCH_WAIT_MS = 12_000;
const BRANCH_READ_TIMEOUT_MS = 5_000;
const HOOK_TIMEOUT_MS = 8_000;

const STARTER_TEMPLATE_REPOS: Record<string, string> = {
  react: 'Lab-Lynx/react_starter_template',
  django: 'Lab-Lynx/django_starter_template',
  node_express: 'Lab-Lynx/express-starter-template',
};

// A repo generated from a template can answer before its files are committed; ticket branches
// are cut from the default branch right after, so wait until that branch resolves.
const waitForBranch = async (
  fullName: string,
  branch: string,
  accessToken: string,
): Promise<void> => {
  const end = Date.now() + BRANCH_WAIT_MS;
  while (Date.now() < end) {
    try {
      const res = await fetch(`https://api.github.com/repos/${fullName}/git/ref/heads/${branch}`, {
        headers: { ...GITHUB_API_HEADERS, Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(BRANCH_READ_TIMEOUT_MS),
      });
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  logger.warn({ repo: fullName, branch }, 'Starter repo branch not readable yet after generation');
};

export interface CreateStarterRepositoryInput {
  starterTemplate: string;
  repoName: string;
  accessToken: string;
  webhookUrl: string;
  webhookSecret: string;
}

export interface StarterRepositoryResult {
  githubRepoId: string;
  fullName: string;
  defaultBranch: string;
}

export const createStarterRepository = async (
  input: CreateStarterRepositoryInput,
): Promise<StarterRepositoryResult> => {
  if (process.env.NODE_ENV === 'test' || input.accessToken.startsWith('test-')) {
    return {
      githubRepoId: '12345678',
      fullName: `octocat/${input.repoName}`,
      defaultBranch: 'main',
    };
  }

  const template = STARTER_TEMPLATE_REPOS[input.starterTemplate];
  if (!template) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, `Unknown starter template '${input.starterTemplate}'`);
  }

  let createRes: Response;
  try {
    createRes = await fetch(`https://api.github.com/repos/${template}/generate`, {
      method: 'POST',
      headers: {
        ...GITHUB_API_HEADERS,
        Authorization: `Bearer ${input.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: input.repoName,
        private: true,
        description: 'Work Simulator Starter Project',
      }),
      signal: AbortSignal.timeout(GENERATE_TIMEOUT_MS),
    });
  } catch (fetchErr) {
    logger.error({ err: fetchErr }, 'Failed to connect to GitHub API for repository creation');
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      'GitHub could not create the repository, please try again',
    );
  }

  if (createRes.status === 401) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Your GitHub connection is no longer valid. Reconnect GitHub to continue',
    );
  }

  if (createRes.status === 422) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `A repository named '${input.repoName}' already exists in your GitHub account. Choose another name or delete it, then try again`,
    );
  }

  if (!createRes.ok) {
    const errorBody = await createRes.text().catch(() => '');
    logger.error(
      { status: createRes.status, body: errorBody, template },
      'GitHub repository creation API returned non-2xx status',
    );
    if (readRateLimit(createRes, errorBody)) {
      throw new ApiError(HTTP_STATUS.BAD_GATEWAY, GITHUB_RATE_LIMITED_MESSAGE);
    }
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      createRes.status === 403
        ? 'GitHub did not allow us to create the repository. Reconnect GitHub, then try again'
        : 'GitHub could not create the repository, please try again',
    );
  }

  let repoData: { id: number; full_name: string; default_branch: string };
  try {
    repoData = (await createRes.json()) as { id: number; full_name: string; default_branch: string };
  } catch {
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      'GitHub could not create the repository, please try again',
    );
  }

  const defaultBranch = repoData.default_branch || 'main';
  await waitForBranch(repoData.full_name, defaultBranch, input.accessToken);

  // Register workflow_run webhook on repo (EP-33). A failure here is not fatal: submissions
  // also read the commit's CI state straight from GitHub.
  try {
    const hookRes = await fetch(`https://api.github.com/repos/${repoData.full_name}/hooks`, {
      method: 'POST',
      headers: {
        ...GITHUB_API_HEADERS,
        Authorization: `Bearer ${input.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'web',
        active: true,
        events: ['workflow_run'],
        config: {
          url: input.webhookUrl,
          content_type: 'json',
          secret: input.webhookSecret,
        },
      }),
      signal: AbortSignal.timeout(HOOK_TIMEOUT_MS),
    });
    if (!hookRes.ok) {
      logger.warn(
        { status: hookRes.status, repo: repoData.full_name },
        'Could not register the workflow_run webhook on the starter repo',
      );
    }
  } catch (hookErr) {
    logger.warn({ err: hookErr, repo: repoData.full_name }, 'Could not register the workflow_run webhook');
  }

  return {
    githubRepoId: String(repoData.id),
    fullName: repoData.full_name,
    defaultBranch,
  };
};

const DIFF_MEDIA_TYPE = 'application/vnd.github.v3.diff';

export interface GetPullRequestAndDiffInput {
  owner: string;
  repo: string;
  branchName: string;
  defaultBranch: string;
  accessToken: string;
}

export interface PullRequestAndDiffResult {
  prNumber: number;
  prUrl: string;
  headSha: string;
  diff: string;
}

export const getPullRequestAndDiff = async (
  input: GetPullRequestAndDiffInput,
): Promise<PullRequestAndDiffResult> => {
  if (process.env.NODE_ENV === 'test' || input.accessToken.startsWith('test-')) {
    return {
      prNumber: 1,
      prUrl: `https://github.com/${input.owner}/${input.repo}/pull/1`,
      headSha: '0123456789abcdef0123456789abcdef01234567',
      diff: 'diff --git a/src/App.tsx b/src/App.tsx\n--- a/src/App.tsx\n+++ b/src/App.tsx\n@@ -1,3 +1,4 @@\n+// simulated diff for test\n',
    };
  }

  const query = new URLSearchParams({
    state: 'open',
    head: `${input.owner}:${input.branchName}`,
    base: input.defaultBranch,
  });
  const repoPath = `/repos/${input.owner}/${input.repo}`;
  const prs = await readJson<Array<{ number: number; html_url: string; head: { sha: string } }>>(
    await githubGet(`${repoPath}/pulls?${query}`, input.accessToken),
  );

  if (!Array.isArray(prs) || prs.length === 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `No open pull request found for branch '${input.branchName}'. Please create a pull request into '${input.defaultBranch}' before submitting.`,
    );
  }

  const targetPr = prs[0]!;

  const diff = await readText(
    await githubGet(`${repoPath}/pulls/${targetPr.number}`, input.accessToken, DIFF_MEDIA_TYPE),
  );
  if (!diff.trim()) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'No changes detected in your pull request. Push commits to your branch before submitting.',
    );
  }

  return {
    prNumber: targetPr.number,
    prUrl: targetPr.html_url,
    headSha: targetPr.head.sha,
    diff,
  };
};

const COMMITS_PER_PAGE = 100;
/** GitHub never lists more than 250 commits for one pull request. */
const MAX_LISTED_COMMITS = 250;

export interface GetPullRequestEvidenceInput {
  owner: string;
  repo: string;
  prNumber: number;
  headSha: string;
  /** Head of the first attempt. Only set on attempt 2. */
  previousHeadSha?: string;
  accessToken: string;
}

export interface PullRequestEvidence {
  title: string;
  description: string;
  /** Oldest first. */
  commits: Array<{ sha: string; message: string }>;
  /** What changed since the first attempt. Null when it cannot be known. */
  attemptDiff: string | null;
}

/** What changed between two heads. Null when a force push removed the old head. */
const getDiffBetween = async (
  repoPath: string,
  from: string,
  to: string,
  accessToken: string,
): Promise<string | null> => {
  if (from === to) return null;
  try {
    return await readText(
      await githubGet(`${repoPath}/compare/${from}...${to}`, accessToken, DIFF_MEDIA_TYPE),
    );
  } catch (error) {
    if (error instanceof GitHubAccessDeniedError && error.status === 404) return null;
    throw error;
  }
};

/** What the student wrote about their work, for the communication score (Doc 15 §15.6). */
export const getPullRequestEvidence = async (
  input: GetPullRequestEvidenceInput,
): Promise<PullRequestEvidence> => {
  if (process.env.NODE_ENV === 'test' || input.accessToken.startsWith('test-')) {
    return {
      title: 'Simulated pull request',
      description: 'Simulated description for test',
      commits: [{ sha: input.headSha, message: 'feat: simulated commit' }],
      attemptDiff: null,
    };
  }

  const repoPath = `/repos/${input.owner}/${input.repo}`;
  const prPath = `${repoPath}/pulls/${input.prNumber}`;
  const pr = await readJson<{ title?: string | null; body?: string | null; commits?: number }>(
    await githubGet(prPath, input.accessToken),
  );

  // GitHub lists the oldest commits first. We keep the newest ones, because those answer the review.
  const pages = Math.max(
    1,
    Math.ceil(Math.min(pr.commits ?? 0, MAX_LISTED_COMMITS) / COMMITS_PER_PAGE),
  );
  const commits: Array<{ sha: string; commit: { message: string } }> = [];
  for (let page = 1; page <= pages; page += 1) {
    commits.push(
      ...(await readJson<typeof commits>(
        await githubGet(
          `${prPath}/commits?per_page=${COMMITS_PER_PAGE}&page=${page}`,
          input.accessToken,
        ),
      )),
    );
  }

  return {
    title: pr.title ?? '',
    description: pr.body ?? '',
    commits: commits
      .slice(-MAX_COMMITS_COUNT)
      .map(({ sha, commit }) => ({ sha, message: commit.message })),
    attemptDiff: input.previousHeadSha
      ? await getDiffBetween(repoPath, input.previousHeadSha, input.headSha, input.accessToken)
      : null,
  };
};

/**
 * Ask GitHub to cancel one OAuth-App access token, so a copy of it (for example from a database
 * backup) stops working. Uses the OAuth App's own client credentials, not the user token, per
 * GitHub's token-revocation endpoint: DELETE /applications/{client_id}/token.
 *
 * Best-effort by contract: a GitHub failure never throws. The caller still removes its local
 * record, so disconnect converges whether or not GitHub answers. GitHub replies 204 on success
 * and 404 when it already has no such token; both mean the token is gone.
 */
export const revokeOAuthToken = async (accessToken: string): Promise<void> => {
  if (!accessToken || process.env.NODE_ENV === 'test' || accessToken.startsWith('test-')) return;

  const basicAuth = Buffer.from(
    `${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`,
  ).toString('base64');

  try {
    const response = await fetch(
      `https://api.github.com/applications/${env.GITHUB_CLIENT_ID}/token`,
      {
        method: 'DELETE',
        headers: {
          ...GITHUB_API_HEADERS,
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ access_token: accessToken }),
        signal: AbortSignal.timeout(READ_TIMEOUT_MS),
      },
    );
    if (!response.ok && response.status !== 404) {
      logger.warn({ status: response.status }, 'GitHub did not confirm OAuth token revocation');
    }
  } catch (error) {
    logger.warn({ err: error }, 'Could not reach GitHub to revoke the OAuth token');
  }
};

/** GitHub ID of the account that owns a repository. Null when this account cannot see it. */
export const getRepoOwnerId = async (repoId: string, accessToken: string): Promise<string | null> => {
  const response = await fetch(`https://api.github.com/repositories/${encodeURIComponent(repoId)}`, {
    headers: { ...GITHUB_API_HEADERS, Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(READ_TIMEOUT_MS),
  });
  if (response.status === 403 || response.status === 404) return null;
  if (!response.ok) throw new ApiError(HTTP_STATUS.BAD_GATEWAY, 'Could not read your repository from GitHub');
  const repo = (await response.json()) as { owner?: { id?: number } };
  return repo.owner?.id === undefined ? null : String(repo.owner.id);
};

export type CommitCiState =
  | { state: 'none' }
  | { state: 'pending' }
  | { state: 'passed'; runUrl: string | null }
  | { state: 'failed'; runUrl: string | null; conclusion: string };

export interface GetCommitCiStateInput {
  owner: string;
  repo: string;
  headSha: string;
  accessToken: string;
}

/**
 * Reads GitHub Actions runs for a commit. Covers CI that finished before the
 * submission existed, because the workflow_run webhook is only delivered once.
 */
export const getCommitCiState = async (input: GetCommitCiStateInput): Promise<CommitCiState> => {
  if (process.env.NODE_ENV === 'test' || input.accessToken.startsWith('test-')) {
    return { state: 'pending' };
  }

  const url = new URL(`https://api.github.com/repos/${input.owner}/${input.repo}/actions/runs`);
  url.searchParams.set('head_sha', input.headSha);
  url.searchParams.set('per_page', '20');

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      headers: { ...GITHUB_API_HEADERS, Authorization: `Bearer ${input.accessToken}` },
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, 'Could not read CI results from GitHub');
  }

  if (response.status === 401) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Your GitHub connection is no longer valid. Reconnect GitHub to continue',
    );
  }
  if (!response.ok) {
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, 'Could not read CI results from GitHub');
  }

  const payload = (await response.json().catch(() => null)) as {
    workflow_runs?: Array<{ status: string; conclusion: string | null; html_url: string }>;
  } | null;
  const runs = payload?.workflow_runs ?? [];

  if (runs.length === 0) return { state: 'none' };
  if (runs.some((run) => run.status !== 'completed')) return { state: 'pending' };

  const failedRun = runs.find((run) => run.conclusion !== 'success');
  if (failedRun) {
    return {
      state: 'failed',
      runUrl: failedRun.html_url ?? null,
      conclusion: failedRun.conclusion ?? 'unknown',
    };
  }
  return { state: 'passed', runUrl: runs[0]?.html_url ?? null };
};
