import type { ExplainerTopic } from './explainers';

/**
 * First-run copy for the dashboard setup panel (FR-100, FR-101). The primer names the terms only.
 * Their wording lives in EXPLAINERS, so onboarding, the ticket page and the popovers agree.
 */
export interface WorkflowPrimerContent {
  title: string;
  intro: string;
  topics: readonly ExplainerTopic[];
}

export const WORKFLOW_PRIMER: WorkflowPrimerContent = {
  title: 'How a ticket becomes finished work',
  intro:
    'This is the loop you repeat on every ticket. It is how real teams ship code. Read it once now, and the "?" buttons on the ticket page will bring it back whenever you need it.',
  topics: ['branch', 'pull-request', 'ci', 'code-review'],
};

export interface SetupRepoNoteContent {
  title: string;
  lines: readonly string[];
  linkLabel: string;
}

export const SETUP_REPO_NOTE: SetupRepoNoteContent = {
  title: 'Read your repository before your first ticket',
  lines: [
    'The repository WorkSim made for you is a real, professional codebase, not a toy example. It has the folder structure, tooling and tests a working team would keep.',
    'Open it and read the README first, then look around the folders and the existing tests. Half an hour there makes your first ticket much easier, and it is what a new developer does on their first day on a team.',
  ],
  linkLabel: 'Open your repository on GitHub',
};
