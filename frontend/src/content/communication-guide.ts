/** Doc 16 §16.5. The ticket page links here, next to the communication score. */
export interface GuideSection {
  id: string;
  title: string;
  intro: string;
  do: string[];
  avoid: string[];
  weak: string;
  good: string;
}

export const COMMUNICATION_GUIDE: GuideSection[] = [
  {
    id: 'asking-for-help',
    title: 'Asking for help',
    intro: 'A clear question gets a useful answer fast. This is true for the AI mentor and for a team.',
    do: ['Say what you want.', 'Say what you tried, and what happened.', 'Ask one question at a time.'],
    avoid: ['"It doesn\'t work."', '"Do it for me."'],
    weak: "I don't understand.",
    good: 'I want the share button to open a menu. I added the icon in `button.tsx` but it does not show on the homepage. Where should I import it?',
  },
  {
    id: 'pull-requests',
    title: 'Writing a pull request description',
    intro: 'The reviewer was not next to you when you wrote the code. The description tells them the story.',
    do: ['Say what changed.', 'Say why.', 'Say how you tested it.'],
    avoid: ['An empty box.'],
    weak: 'done',
    good: 'Adds a share button with an icon. It follows the design system focus style. I tested it with the keyboard and added two tests.',
  },
  {
    id: 'commit-messages',
    title: 'Writing commit messages',
    intro: 'Months later, somebody reads these lines to find out why the code is like this.',
    do: ['Start with a verb.', 'Be specific.', 'Keep it short.'],
    avoid: ['"fix"', '"update"', '"wip"'],
    weak: 'fix stuff',
    good: 'Add share icon to Button variants',
  },
  {
    id: 'review-comments',
    title: 'Responding to review comments',
    intro: 'A review is a conversation. You do not have to agree, but you have to answer.',
    do: ['Answer every point.', 'Say what you changed.', 'If you disagree, say so and say why.'],
    avoid: ['Ignoring a point.'],
    weak: 'ok',
    good: 'Fixed the focus state in `button.tsx`. I kept the label as is because the design system uses it. Happy to change it.',
  },
];
