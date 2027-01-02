import { ROUTES } from '@/constants';
import { RUBRIC_CATEGORIES } from '@/config/rubric';
import { PASS_DAYS, PASS_PRICE } from './plans';

export interface FaqItem {
  question: string;
  answer: string;
  link?: { label: string; to: string };
}

const rubric = RUBRIC_CATEGORIES.map(({ label, weightPercent }) => `${label} (${weightPercent})`).join(', ');

/** The nine questions of Doc 16 §16.3. The answers follow docs 14 and 15 and the Privacy page. */
export const FAQ: FaqItem[] = [
  {
    question: 'What is WorkSim?',
    answer:
      'WorkSim is a place to practice the daily work of a developer. You get a ticket, write the code in your own editor, open a pull request on GitHub, and get a review.',
    link: { label: 'See how it works', to: ROUTES.HOW_IT_WORKS },
  },
  {
    question: 'Do I need experience?',
    answer:
      'You need the basics of one track and a GitHub account. You do not need a job or a portfolio. The first tickets are small, and they get harder when you finish more.',
  },
  {
    question: 'Which languages can I use?',
    answer:
      'There are three tracks: React with TypeScript, Node.js with Express and TypeScript, and Django with Python.',
  },
  {
    question: 'How is my work scored?',
    answer: `An AI evaluator uses the same rubric for everybody, with 100 points: ${rubric}. You can submit each ticket twice. The first time you get feedback without a score, the second time you get your final score.`,
  },
  {
    question: 'Does the AI write my code?',
    answer:
      'No. The mentor asks questions and gives hints, but it does not give you the finished answer. You write the code.',
  },
  {
    question: 'What is the certificate?',
    answer:
      'It records your finished practice work. You can claim it after 10 finished tickets with an average of at least 70, with at least 2 Level 1, 3 Level 2 and 3 Level 3 tickets among them. Tickets from every track you practice count together. Anyone with the link can check it. It is not a degree, and no employer has verified it. The free plan has 3 tickets, so you need a pass to get it.',
  },
  {
    question: 'How do I pay?',
    answer: `Your first 3 tickets are free. After that a pass costs ${PASS_PRICE} for ${PASS_DAYS} days. Send the exact amount by CBE, Telebirr or another Ethiopian bank or wallet that the billing page shows, then paste the reference in WorkSim. The pass does not renew by itself.`,
    link: { label: 'Read the refund rules', to: ROUTES.REFUNDS },
  },
  {
    question: 'What happens to my code and chat?',
    answer:
      'Your code is in your own GitHub repository. To help you and to score your work, we send your code changes and your mentor messages to AI providers. Do not write passwords or other secrets there.',
    link: { label: 'Read the Privacy page', to: ROUTES.PRIVACY },
  },
  {
    question: 'How do I get help?',
    answer: 'Send us a message. We usually answer within 1–2 business days.',
    link: { label: 'Contact us', to: ROUTES.CONTACT },
  },
];
