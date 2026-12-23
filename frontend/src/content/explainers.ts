/** EX-01 to EX-08 (Doc 16 §16.4). The How it works page and the small popovers show the same text. */
export interface Explainer {
  term: string;
  whatItIs: string;
  onWorkSim: string;
  atWork: string;
}

export const EXPLAINERS = {
  ticket: {
    term: 'Ticket',
    whatItIs: 'A small, clear task someone asks you to do.',
    onWorkSim: 'Each ticket has a story, acceptance criteria and a test checklist.',
    atWork: 'Teams track work as tickets so everyone knows what is next.',
  },
  branch: {
    term: 'Branch',
    whatItIs: 'A separate copy of the code where you can work safely.',
    onWorkSim: 'We create a branch for your ticket in your own repo.',
    atWork: 'Nobody edits the main code directly.',
  },
  commit: {
    term: 'Commit',
    whatItIs: 'A saved step in your work, with a short message.',
    onWorkSim: 'Write what you did and why in each commit. We read them.',
    atWork: 'Good commits make problems easy to find later.',
  },
  'pull-request': {
    term: 'Pull request',
    whatItIs: 'A request to add your branch to the main code, so others can review it.',
    onWorkSim: 'Open one when you are ready. We check it.',
    atWork: 'Every change is reviewed before it ships.',
  },
  tests: {
    term: 'Automated tests',
    whatItIs: 'Code that checks if your code works.',
    onWorkSim: 'They run on every push. Failing tests lower your score.',
    atWork: 'Tests stop old features from breaking.',
  },
  ci: {
    term: 'CI',
    whatItIs: 'A robot that runs the tests and checks on every push.',
    onWorkSim: 'GitHub Actions runs it in your repo and we read the result.',
    atWork: 'Teams do not merge code that fails CI.',
  },
  cd: {
    term: 'CD',
    whatItIs: 'The step after CI that puts checked code in front of users.',
    onWorkSim: 'Your starter repo practises CI. We explain CD so you know what comes next.',
    atWork: 'Many teams ship small changes many times a day.',
  },
  'code-review': {
    term: 'Code review',
    whatItIs: 'Someone reads your change and gives feedback.',
    onWorkSim: 'Review 1 gives feedback only. Review 2 gives your score.',
    atWork: 'Reviews catch mistakes and share knowledge.',
  },
} satisfies Record<string, Explainer>;

export type ExplainerTopic = keyof typeof EXPLAINERS;

export const EXPLAINER_TOPICS = Object.keys(EXPLAINERS) as ExplainerTopic[];
