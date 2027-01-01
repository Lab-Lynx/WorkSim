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
      'Create an account and follow the setup steps. Connect your GitHub account and choose a development track supported by WorkSim.',
    ],
    note: {
      title: 'You will need',
      items: ['A GitHub account and a compatible local development environment.'],
    },
    preview: {
      title: 'setup',
      lines: ['React', 'Node.js / Express', 'Django'],
    },
  },
  {
    label: 'Understand your ticket',
    title: 'Understand your ticket',
    text: [
      'Each ticket defines a development task, its requirements, and the expected outcome.',
    ],
    note: {
      title: 'Before writing code',
      items: [
        'Read the task description.',
        'Identify the acceptance criteria.',
        'Review the relevant project instructions.',
        'Ask the AI mentor for guidance if you need help understanding the task.',
      ],
    },
    preview: {
      title: 'ticket',
      lines: ['Story', 'Acceptance criteria', 'Files to look at', 'Test checklist'],
    },
  },
  {
    label: 'Local development',
    title: 'Build locally',
    text: [
      'Work in your own IDE, such as VS Code. Follow the repository setup instructions, create a branch, implement your solution, and run the relevant tests.',
    ],
    preview: {
      title: 'VS Code',
      lines: ['git clone <your repository>', 'git checkout <ticket branch>', 'npm install', 'npm test'],
    },
  },
  {
    label: 'GitHub workflow',
    title: 'Open a pull request',
    text: [
      'When your implementation is ready, push your branch to GitHub and open a pull request according to the task instructions.',
      'Your pull request provides the submission for evaluation.',
      'Return to WorkSim and submit the PR link through the task interface.',
    ],
    preview: {
      title: 'GitHub',
      lines: [
        'git add .',
        'git commit -m "Add pagination to activity feed"',
        'git push',
        '# now open the pull request on GitHub',
      ],
    },
  },
  {
    label: 'Intelligent review',
    title: 'Receive feedback',
    text: [
      'Your first submission is intended to provide feedback rather than a final score.',
      'Use the review to understand potential issues, identify improvements, and refine your implementation.',
      'Feedback should help you understand what needs attention—not leave you guessing about what to do next.',
    ],
    preview: {
      title: 'review',
      lines: ['Tests: passed or failed', 'Feedback on your code', 'Tips for your communication', 'No score yet'],
    },
  },
  {
    label: 'Iterate',
    title: 'Improve and resubmit',
    text: [
      'Make the necessary changes in your local development environment. Push your updates and resubmit your work according to the workflow.',
      'Your second submission receives the final evaluation under the current product rules.',
    ],
    preview: {
      title: 'diff',
      lines: [
        '40%  Requirements met',
        '25%  Correctness & tests',
        '20%  Code quality',
        '15%  Problem-solving & communication',
      ],
    },
  },
  {
    label: 'Experience profile',
    title: 'Review your progress',
    text: [
      'Examine your evaluation, understand your strengths and weaknesses, and use the feedback to guide your next practice session.',
      'Completed work is kept in your private Experience Profile as a record of your practice.',
    ],
    preview: {
      title: 'progress',
      lines: ['10 finished tickets, any track', 'Average score of 70% or more', 'Verified email'],
    },
  },
];

export const REVIEW_NOTE =
  'AI can be wrong. Read the feedback like a comment from a colleague: think about it, then decide.';

export const HOW_IT_WORKS_HERO = {
  eyebrow: 'How it works',
  title: 'Learn the workflow',
  titleEnd: 'behind the code.',
  description:
    'WorkSim guides you through realistic software engineering tasks from understanding requirements to submitting a pull request and improving your solution through feedback.',
  ctaLabel: 'Get Started',
} as const;

export interface FocusArea {
  id: 'tickets' | 'github' | 'tools' | 'mentor' | 'rubric' | 'profile';
  title: string;
  description: string;
}

export const PRACTICE_INTENT = {
  eyebrow: 'Get certified',
  title: 'Everything you need to practice with intent',
  description:
    'Explore how our six focus areas drive meaningful change through practical knowledge, local coding, pull requests, automated rubric reviews, and verified profile growth.',
  platformsLabel: 'Platforms',
  automationsLabel: 'Automations',
  platforms: [
    {
      id: 'tickets',
      title: 'Real Tickets',
      description: 'Clear criteria & scoped tasks.',
    },
    {
      id: 'github',
      title: 'GitHub Native',
      description: 'Local IDE & clean PR workflow.',
    },
    {
      id: 'tools',
      title: 'No Lock-In',
      description: 'Work in VS Code, Cursor, or your tools.',
    },
  ] satisfies FocusArea[],
  automations: [
    {
      id: 'mentor',
      title: 'AI Mentor',
      description: 'Guides thoughtfully, never spoils.',
    },
    {
      id: 'rubric',
      title: 'Rubric Feedback',
      description: 'Scored on engineering standards.',
    },
    {
      id: 'profile',
      title: 'Experience Profile',
      description: 'Verifiable record of momentum.',
    },
  ] satisfies FocusArea[],
} as const;

