import { FREE_TICKETS_TOTAL_FALLBACK } from '@/config/app.config';
import { PLAN, ROUTES } from '@/constants';

/**
 * The plans on the public pages. A visitor has no account, so the price cannot come from the
 * server here. Change it together with PASS_PRICE_ETB in the backend. The billing page always
 * shows the server's price.
 */
export const PASS_PRICE = '450 ETB';
export const PASS_DAYS = 30;
const FREE = FREE_TICKETS_TOTAL_FALLBACK;

export const PLANS = [
  {
    id: 'explorer',
    name: 'Explorer',
    text: 'To try how WorkSim works',
    price: '0 ETB',
    period: `${FREE} free tickets`,
    action: { label: 'Get started', to: ROUTES.REGISTER },
    features: [
      `${FREE} full tickets, no payment`,
      'AI mentor with guided hints',
      'Feedback and a score for each ticket',
    ],
  },
  {
    id: 'practitioner',
    name: PLAN.NAME,
    text: 'To practice every day',
    price: PASS_PRICE,
    period: `for ${PASS_DAYS} days`,
    action: { label: 'Get the pass', to: ROUTES.BILLING },
    features: [
      'New tickets every day, up to 3 finished a day',
      'AI mentor with guided hints',
      'Feedback and a score for each ticket',
      'A certificate after 10 finished tickets with a good average',
    ],
  },
  {
    id: 'cohort',
    name: 'Cohort',
    text: 'For schools and learning groups',
    price: 'Custom',
    period: '',
    action: { label: 'Talk to us', to: `${ROUTES.CONTACT}?topic=team` },
    features: [
      'Everything in Practitioner',
      'One plan for your whole group',
      'We talk about what your group needs',
    ],
  },
] as const;

/** One value per plan, in the order of PLANS. `true` is a check mark, `false` is a dash. */
export const PLAN_COMPARISON: { label: string; values: (string | boolean)[] }[] = [
  { label: 'Practice tickets', values: [`${FREE} in total`, 'Up to 3 a day', 'Up to 3 a day'] },
  { label: 'AI mentor', values: [true, true, true] },
  { label: 'Feedback on every submission', values: [true, true, true] },
  { label: 'GitHub pull request workflow', values: [true, true, true] },
  { label: 'Private Experience Profile', values: [true, true, true] },
  { label: 'Certificate (needs 10 finished tickets)', values: [false, true, true] },
  { label: 'One plan for a group', values: [false, false, true] },
  { label: 'Price', values: ['0 ETB', `${PASS_PRICE} / ${PASS_DAYS} days`, 'Custom'] },
];

export const PAYMENT_NOTE =
  'Pay by CBE, Telebirr or another Ethiopian bank or wallet that the billing page shows. The pass does not renew by itself. To stop, simply do not buy a new one.';
