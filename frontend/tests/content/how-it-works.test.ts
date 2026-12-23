import { describe, expect, it } from 'vitest';
import { RUBRIC_CATEGORIES } from '@/config/rubric';
import { HOW_IT_WORKS_STEPS, WORK_FLOW } from '@/content/how-it-works';

describe('how it works content', () => {
  it('goes from the ticket to the merge', () => {
    expect(WORK_FLOW.map(({ label }) => label)).toEqual([
      'Ticket',
      'Branch',
      'Commits',
      'Pull request',
      'CI',
      'Review',
      'Merge',
    ]);
  });

  it('shows the same score weights as the product', () => {
    const lines = HOW_IT_WORKS_STEPS.flatMap(({ preview }) => preview.lines);
    for (const { label, weightPercent } of RUBRIC_CATEGORIES) {
      expect(lines).toContain(`${weightPercent}%  ${label}`);
    }
  });
});
