import { describe, expect, it } from 'vitest';
import * as landing from '@/content/landing';
import { FAQ } from '@/content/faq';
import { PLAN_COMPARISON, PLANS } from '@/content/plans';
import { TESTIMONIALS } from '@/content/testimonials';
import testimonialsCode from '@/content/testimonials.ts?raw';

const words = JSON.stringify([landing, FAQ, PLANS, PLAN_COMPARISON]);

describe('words of the public site', () => {
  it('makes no promise that is not true', () => {
    expect(words).not.toMatch(/unlimited|annual|yearly|public (experience )?profile|guarantee/i);
  });

  it('answers the nine questions of the spec', () => {
    expect(FAQ.map(({ question }) => question)).toEqual([
      'What is WorkSim?',
      'Do I need experience?',
      'Which languages can I use?',
      'How is my work scored?',
      'Does the AI write my code?',
      'What is the certificate?',
      'How do I pay?',
      'What happens to my code and chat?',
      'How do I get help?',
    ]);
    expect(FAQ[3]?.answer).toContain('Requirements met (40)');
  });

  it('has the agreed prices and actions', () => {
    expect(PLANS.map(({ price, period, action }) => [price, period, action.to])).toEqual([
      ['0 ETB', '3 free tickets', '/register'],
      ['450 ETB', 'for 30 days', '/billing'],
      ['Custom', '', '/contact?topic=team'],
    ]);
    for (const { values } of PLAN_COMPARISON) expect(values).toHaveLength(PLANS.length);
  });

  it('says in the code that the quotes are mock data', () => {
    expect(testimonialsCode).toContain('MOCK DATA');
    expect(TESTIMONIALS).toHaveLength(3);
  });

  it('sends every social icon to our own site for now', () => {
    expect(new Set(landing.SOCIAL_LINKS.map(({ href }) => href))).toEqual(
      new Set(['https://worksim.ethiodeploy.com'])
    );
  });
});
