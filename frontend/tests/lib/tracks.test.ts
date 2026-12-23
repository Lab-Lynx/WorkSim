import { describe, expect, it } from 'vitest';
import { TRACKS, userRepos } from '@/lib/tracks';
import type { Repo } from '@/types';

const repo = (starterTemplate: Repo['starterTemplate']): Repo => ({
  fullName: `ada/${starterTemplate}`,
  starterTemplate,
  defaultBranch: 'main',
});
const base = { connected: true, githubLogin: 'ada' };

describe('tracks', () => {
  it('has the three tracks', () => {
    expect(TRACKS.map((track) => track.id)).toEqual(['react', 'node_express', 'django']);
  });

  it('gives all repositories, also when the server knows only one', () => {
    const [react, django] = [repo('react'), repo('django')];
    expect(userRepos({ ...base, repo: react, repos: [react, django] })).toEqual([react, django]);
    expect(userRepos({ ...base, repo: react })).toEqual([react]);
    expect(userRepos({ ...base, repo: null })).toEqual([]);
    expect(userRepos(undefined)).toEqual([]);
  });
});
