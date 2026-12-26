import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GitHubAccessDeniedError,
  GitHubProviderError,
  GitHubRateLimitError,
  GitHubTokenInvalidError,
  createBranch,
  createStarterRepository,
  getPullRequestAndDiff,
  getPullRequestEvidence,
} from '../../src/integrations/github.js';

/** Fake GitHub: answers by path. A path without an answer fails the test. */
type Answer = { status?: number; body?: unknown; headers?: Record<string, string> };
let answers: Record<string, Answer>;
const fetchMock = vi.fn(async (url: string, init: { headers: Record<string, string> }) => {
  const path = url.replace('https://api.github.com', '');
  const key = init.headers.Accept?.includes('diff') ? `diff ${path}` : path;
  const answer = answers[key];
  if (!answer) throw new Error(`Unexpected call: ${key}`);
  const { status = 200, body = '', headers = {} } = answer;
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers });
});

const PR = '/repos/ada/app/pulls/7';
const COMMITS = `${PR}/commits?per_page=100`;
const LIST = '/repos/ada/app/pulls?state=open&head=ada%3Aticket%2Fx&base=main';
const input = { owner: 'ada', repo: 'app', prNumber: 7, headSha: 'new', accessToken: 'gho_secret' };
const branch = { owner: 'ada', repo: 'app', branchName: 'ticket/x', defaultBranch: 'main', accessToken: 'gho_secret' };
const commit = (n: number) => ({ sha: `sha${n}`, commit: { message: `commit ${n}` }, author: { email: 'x' } });
const commits = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => commit(from + i));

describe('GitHub pull request reads', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('NODE_ENV', 'production');
    answers = {
      [PR]: { body: { title: 'Add search', body: 'Why and how', commits: 2 } },
      [`${COMMITS}&page=1`]: { body: commits(1, 2) },
      'diff /repos/ada/app/compare/old...new': { body: '+ changed' },
    };
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('reads title, description and commits, and no diff on attempt 1', async () => {
    await expect(getPullRequestEvidence(input)).resolves.toEqual({
      title: 'Add search',
      description: 'Why and how',
      commits: [
        { sha: 'sha1', message: 'commit 1' },
        { sha: 'sha2', message: 'commit 2' },
      ],
      attemptDiff: null,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('keeps the newest 30 of many commits, oldest first', async () => {
    answers[PR] = { body: { title: 't', body: null, commits: 105 } };
    answers[`${COMMITS}&page=1`] = { body: commits(1, 100) };
    answers[`${COMMITS}&page=2`] = { body: commits(101, 105) };
    const evidence = await getPullRequestEvidence(input);
    expect(evidence.description).toBe('');
    expect(evidence.commits).toHaveLength(30);
    expect([evidence.commits[0]?.sha, evidence.commits[29]?.sha]).toEqual(['sha76', 'sha105']);
  });

  it('never asks for more than the 250 commits GitHub can list', async () => {
    answers[PR] = { body: { title: 't', body: '', commits: 5000 } };
    for (const page of [1, 2, 3]) answers[`${COMMITS}&page=${page}`] = { body: [commit(page)] };
    expect((await getPullRequestEvidence(input)).commits).toHaveLength(3);
  });

  it('reads what changed since attempt 1', async () => {
    await expect(getPullRequestEvidence({ ...input, previousHeadSha: 'old' })).resolves.toMatchObject({
      attemptDiff: '+ changed',
    });
    await expect(getPullRequestEvidence({ ...input, previousHeadSha: 'new' })).resolves.toMatchObject({
      attemptDiff: null,
    });
  });

  it('continues without the change when a force push removed the old head', async () => {
    answers['diff /repos/ada/app/compare/old...new'] = { status: 404 };
    await expect(getPullRequestEvidence({ ...input, previousHeadSha: 'old' })).resolves.toMatchObject({
      attemptDiff: null,
    });
  });

  it('returns the pull request and its diff', async () => {
    answers[LIST] = { body: [{ number: 7, html_url: 'https://github.com/ada/app/pull/7', head: { sha: 'new' } }] };
    answers[`diff ${PR}`] = { body: 'diff --git a b' };
    await expect(getPullRequestAndDiff(branch)).resolves.toEqual({
      prNumber: 7,
      prUrl: 'https://github.com/ada/app/pull/7',
      headSha: 'new',
      diff: 'diff --git a b',
    });
  });

  it('asks for a pull request, or for changes, when there are none', async () => {
    answers[LIST] = { body: [] };
    await expect(getPullRequestAndDiff(branch)).rejects.toMatchObject({ statusCode: 400 });
    answers[LIST] = { body: [{ number: 7, html_url: 'u', head: { sha: 'new' } }] };
    answers[`diff ${PR}`] = { body: ' \n' };
    await expect(getPullRequestAndDiff(branch)).rejects.toMatchObject({ statusCode: 400 });
  });

  const reset = String(Math.floor(Date.now() / 1000) + 600);
  it.each<[string, Answer, new (...args: never[]) => Error]>([
    ['429', { status: 429, headers: { 'retry-after': '30' } }, GitHubRateLimitError],
    ['403 with no requests left', { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': reset } }, GitHubRateLimitError],
    ['403 secondary limit', { status: 403, body: { message: 'You have exceeded a secondary rate limit' } }, GitHubRateLimitError],
    ['403 from an organization policy', { status: 403, body: { message: 'OAuth App access restrictions' }, headers: { 'x-ratelimit-remaining': '4000' } }, GitHubAccessDeniedError],
    ['404', { status: 404 }, GitHubAccessDeniedError],
    ['401', { status: 401 }, GitHubTokenInvalidError],
    ['500', { status: 500, body: '<html>' }, GitHubProviderError],
    ['an answer that is not JSON', { body: '<html>' }, GitHubProviderError],
  ])('turns %s into a typed error', async (_name, answer, type) => {
    answers[PR] = answer;
    answers[LIST] = answer;
    for (const call of [getPullRequestEvidence(input), getPullRequestAndDiff(branch)]) {
      const error = await call.catch((e: unknown) => e);
      expect(error).toBeInstanceOf(type);
      expect((error as Error).message).not.toMatch(/OAuth App access|secondary/);
    }
  });

  it('knows how long to wait after a rate limit', async () => {
    answers[PR] = { status: 429, headers: { 'retry-after': '30' } };
    await expect(getPullRequestEvidence(input)).rejects.toMatchObject({ retryAfterSeconds: 30 });
    answers[PR] = { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': reset } };
    const error = (await getPullRequestEvidence(input).catch((e: unknown) => e)) as GitHubRateLimitError;
    expect(error.retryAfterSeconds).toBeGreaterThan(590);
  });

  it('notices a rate limit while creating the branch or the repository', async () => {
    const limited = { status: 403, body: { message: 'API rate limit exceeded' } };
    answers['/repos/ada/app/git/ref/heads/main'] = limited;
    await expect(createBranch({ ...branch, baseBranch: 'main' })).rejects.toBeInstanceOf(GitHubRateLimitError);
    answers['/repos/Lab-Lynx/react_starter_template/generate'] = limited;
    await expect(
      createStarterRepository({
        starterTemplate: 'react',
        repoName: 'app',
        accessToken: 'gho_secret',
        webhookUrl: 'https://api.example.com/hook',
        webhookSecret: 's',
      }),
    ).rejects.toMatchObject({ statusCode: 502, message: expect.stringMatching(/limiting requests/) });
  });

  it('turns a lost connection into a typed error', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(getPullRequestEvidence(input)).rejects.toBeInstanceOf(GitHubProviderError);
  });
});
