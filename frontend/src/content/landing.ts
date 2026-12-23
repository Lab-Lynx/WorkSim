import { ROUTES } from '@/constants';

/** All words of the landing page (Doc 16 §16.3, A-92). Say only what is true today. */

export const HERO = {
  eyebrow: 'Practice with purpose',
  text: 'Practice real tickets, pull requests and code reviews with an AI mentor.',
  note: 'No polished portfolio needed. Just curiosity and the will to build.',
} as const;

export const WHY = {
  eyebrow: 'Why choose us',
  title: 'Knowing how to code is only the beginning.',
  text: 'Tutorials teach you concepts. Personal projects help you practice. But work in a software team needs more: tickets, branches, reviews and clear writing. WorkSim gives you a place to practice them.',
  rows: [
    {
      topic: 'Requirements and scope',
      us: ['Realistic tickets', 'Tasks with clear requirements, acceptance criteria and a test checklist.'],
      others: 'Often a finished answer to copy, without requirements to read.',
    },
    {
      topic: 'Git and teamwork',
      us: ['Work on GitHub', 'Branches, clean commits and pull requests in your own repository.'],
      others: 'Often commits straight to main, with nobody who reviews them.',
    },
    {
      topic: 'Feedback and review',
      us: ['Useful feedback', 'A review of your pull request: what is good, what to change, and why.'],
      others: 'Often only "it runs" or "it does not run".',
    },
    {
      topic: 'Score and progress',
      us: ['A fixed rubric', 'You see how your requirements, tests, code and communication are scored.'],
      others: 'Often no way to know how good your work is.',
    },
  ],
} as const;

export const LEARN = {
  badge: 'A better way to get ready',
  text: 'The loop is simple. The confidence you build in it is not.',
  steps: [
    { icon: 'ticket', title: 'Get a real ticket', text: 'A task with a clear goal, like in a real team.' },
    { icon: 'code', title: 'Code in your own editor', text: 'Use the tools you know and open a pull request.' },
    { icon: 'score', title: 'Get feedback and a score', text: 'Improve your work after the first review, then get your score.' },
  ],
  /** An example, not a real person. The page says so. */
  example: {
    id: 'Example ticket',
    score: '96%',
    title: 'Add pagination to the activity feed',
    text: 'Show a loading state while the next page loads.',
  },
} as const;

export const WORKFLOW = {
  eyebrow: 'Workflow',
  title: 'From ticket to score in six steps',
  text: 'The same steps that developers do every week in a team.',
  steps: [
    {
      label: 'Workspace setup',
      title: 'Set up your workspace',
      text: 'Create your account, connect GitHub and choose a track: React, Node.js or Django. We create a starter repository for you.',
      more: 'The repository is yours. It stays in your own GitHub account.',
      picture: 'editor',
    },
    {
      label: 'Ticket',
      title: 'Get a ticket',
      text: 'Read the task, its acceptance criteria and its test checklist. The first tickets are easier, the later ones are harder.',
      more: 'Plan small steps before you start. Ask the mentor when something is not clear.',
      picture: 'tickets',
    },
    {
      label: 'Local development',
      title: 'Build in your editor',
      text: 'Write the code on your computer, in VS Code, Cursor or any editor that you like.',
      more: 'Make small commits, and run the tests while you work.',
      picture: 'code',
    },
    {
      label: 'GitHub workflow',
      title: 'Submit your pull request',
      text: 'Open a pull request on GitHub and submit it in WorkSim. We read your changes, your commits and the test results.',
      more: 'Say what you changed and why. Clear writing is part of the score.',
      picture: 'pull-request',
    },
    {
      label: 'Review',
      title: 'Learn from feedback',
      text: 'The first review tells you what is good and what to improve. It has no score yet.',
      more: 'Fix the points, or explain your choice in the pull request.',
      picture: 'review',
    },
    {
      label: 'Score',
      title: 'See your result',
      text: 'Submit again to get your final score. Each finished ticket goes to your Experience Profile.',
      more: 'Your profile is private. Only you can see it.',
      picture: 'result',
    },
  ],
} as const;

export const FEATURES = {
  eyebrow: 'Features',
  title: 'Everything you need to practice',
  text: 'Realistic tickets, a mentor who does not give the answer away, and a fair score.',
} as const;

/** From the real template `react-shared-cart-state` in backend/src/ticket-templates. */
export const TICKET_PREVIEW = {
  title: 'Shared cart across components',
  why: 'Shared state keeps the cart and its badge the same on every part of the page.',
  concepts: ['Props', 'State management'],
  minutes: 60,
  criteria: [
    'Create a CartProvider that keeps the quantities and the total',
    'The header badge and the cart drawer change when items change',
  ],
  checklist: [
    'Adding an item changes the count in the header at once',
    'Removing all items shows the empty cart',
  ],
} as const;

/** The three levels per track. The words follow backend/src/ticket-templates/concepts.ts. */
export const CONCEPT_LADDERS = [
  {
    track: 'React',
    levels: [
      'Props, events, lists',
      'Forms, data fetching, routing',
      'State management, optimistic updates, accessibility',
    ],
  },
  {
    track: 'Node.js',
    levels: [
      'Routes, validation, errors',
      'Service layer, pagination, login',
      'Roles, transactions, safe retries',
    ],
  },
  {
    track: 'Django',
    levels: [
      'Models, views, URLs',
      'Serializers, filtering, custom actions',
      'Permissions, faster queries, transactions',
    ],
  },
] as const;

export const CERTIFICATE_TEXT =
  'Anyone can check it. It records practice work. It is not a degree.';

export const CTA = {
  title: 'Built around practice',
  text: 'Learn how software teams work: do the steps, learn from feedback, and improve one task at a time.',
} as const;

/** The real addresses come later. Until then every icon opens our own site (user decision). */
const SOCIAL_LINK = 'https://worksim.ethiodeploy.com';
export const SOCIAL_LINKS = [
  { name: 'Discord', href: SOCIAL_LINK },
  { name: 'LinkedIn', href: SOCIAL_LINK },
  { name: 'X', href: SOCIAL_LINK },
] as const;

export const NAV_LINKS = [
  { label: 'How it works', to: ROUTES.HOW_IT_WORKS },
  { label: 'Pricing', to: ROUTES.PRICING },
  { label: 'Features', to: `${ROUTES.HOME}#features` },
  { label: 'Contact', to: ROUTES.CONTACT },
] as const;

export const FOOTER_LINKS = [
  { label: 'Terms', to: ROUTES.TERMS },
  { label: 'Privacy', to: ROUTES.PRIVACY },
  { label: 'Refunds', to: ROUTES.REFUNDS },
  { label: 'Communication guide', to: ROUTES.COMMUNICATION_GUIDE },
] as const;
