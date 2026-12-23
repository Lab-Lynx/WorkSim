import type { ExplainerTopic } from './explainers';

/** The line of boxes at the top (Doc 16 §16.4). Each box goes to its explanation. */
export const WORK_FLOW: { label: string; topic: ExplainerTopic }[] = [
  { label: 'Ticket', topic: 'ticket' },
  { label: 'Branch', topic: 'branch' },
  { label: 'Commits', topic: 'commit' },
  { label: 'Pull request', topic: 'pull-request' },
  { label: 'CI', topic: 'ci' },
  { label: 'Review', topic: 'code-review' },
  { label: 'Merge', topic: 'cd' },
];

export interface HowItWorksStep {
  label: string;
  title: string;
  text: string[];
  note?: { title: string; items: string[] };
  /** The small dark window next to the text. Plain lines, so it stays true and easy to change. */
  preview: { title: string; lines: string[] };
}

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    label: 'Workspace setup',
    title: 'Create your workspace',
    text: [
      'Create an account and verify your email. Connect your GitHub account and choose a track.',
      'WorkSim creates a starter repository in your own GitHub account. It belongs to you.',
    ],
    note: {
      title: 'You will need',
      items: ['A GitHub account', 'A code editor, Git and Node.js or Python on your computer'],
    },
    preview: {
      title: 'Choose a track',
      lines: ['React', 'Node.js / Express', 'Django'],
    },
  },
  {
    label: 'Your ticket',
    title: 'Understand your ticket',
    text: ['Each ticket has a story, acceptance criteria and a test checklist. We create a branch for it.'],
    note: {
      title: 'Before you write code',
      items: [
        'Read the whole ticket',
        'Find the files it talks about',
        'Read the acceptance criteria one by one',
        'Ask the AI mentor if something is not clear',
      ],
    },
    preview: {
      title: 'Ticket',
      lines: ['Story', 'Acceptance criteria', 'Files to look at', 'Test checklist'],
    },
  },
  {
    label: 'Local development',
    title: 'Build in your own editor',
    text: [
      'Clone your repository, open the ticket branch, write the code and run the tests.',
      'WorkSim does not replace your tools. You work in the same way as in a real team.',
    ],
    preview: {
      title: 'Terminal',
      lines: ['git clone <your repository>', 'git checkout <ticket branch>', 'npm install', 'npm test'],
    },
  },
  {
    label: 'GitHub workflow',
    title: 'Open a pull request',
    text: [
      'Push your branch and open a pull request on GitHub. Write what you changed, why, and how you tested it.',
      'Then press "Submit for review" on your ticket. WorkSim finds the pull request itself.',
    ],
    preview: {
      title: 'Terminal',
      lines: [
        'git add .',
        'git commit -m "Add share icon to Button variants"',
        'git push',
        '# now open the pull request on GitHub',
      ],
    },
  },
  {
    label: 'Review 1',
    title: 'Get feedback',
    text: [
      'The tests run in your repository. Then an AI reviewer reads your change.',
      'The first review gives you feedback only. There is no score yet, so you can learn without fear.',
    ],
    preview: {
      title: 'Review 1',
      lines: ['Tests: passed or failed', 'Feedback on your code', 'Tips for your communication', 'No score yet'],
    },
  },
  {
    label: 'Review 2',
    title: 'Improve and send it again',
    text: [
      'Change your code, push, and send it again. The second review gives your final score.',
      'You have two reviews for each ticket, so use the first one well.',
    ],
    preview: {
      title: 'How the score works',
      lines: [
        '40%  Requirements met',
        '25%  Correctness & tests',
        '20%  Code quality',
        '15%  Problem-solving & communication',
      ],
    },
  },
  {
    label: 'Your progress',
    title: 'See your progress',
    text: [
      'Your experience profile keeps every finished ticket with its feedback and score. It is private.',
      'When you reach the goal, you can claim a certificate with a public link.',
    ],
    preview: {
      title: 'Certificate goal',
      lines: ['5 finished tickets', 'Average score of 60% or more', 'Verified email'],
    },
  },
];

export const REVIEW_NOTE =
  'AI can be wrong. Read the feedback like a comment from a colleague: think about it, then decide.';
