import type { GitHubConnectionSummary, Repo, StarterTemplate } from '@/types';

export interface Track {
  id: StarterTemplate;
  kind: string;
  label: string;
  detail: string;
}

/** The tracks a user can choose. A user has at most one repository for each. */
export const TRACKS: readonly Track[] = [
  { id: 'react', kind: 'Frontend', label: 'React', detail: 'Vite, TypeScript' },
  { id: 'node_express', kind: 'Backend', label: 'Node.js', detail: 'Express, TypeScript' },
  { id: 'django', kind: 'Backend', label: 'Django', detail: 'Python' },
];

/** All repositories of the user, the oldest first. A server from before `repos` sends only `repo`. */
export function userRepos(connection: GitHubConnectionSummary | undefined): Repo[] {
  if (connection?.repos) return connection.repos;
  return connection?.repo ? [connection.repo] : [];
}
