import { describe, expect, it } from 'vitest';
import { EXPLAINER_TOPICS, EXPLAINERS } from '@/content/explainers';

describe('explainers', () => {
  it('has the eight words in the order of the work', () => {
    expect(EXPLAINER_TOPICS).toEqual([
      'ticket',
      'branch',
      'commit',
      'pull-request',
      'tests',
      'ci',
      'cd',
      'code-review',
    ]);
  });

  it('keeps every line short', () => {
    for (const { whatItIs, onWorkSim, atWork } of Object.values(EXPLAINERS)) {
      for (const line of [whatItIs, onWorkSim, atWork]) {
        expect(line).toMatch(/^[A-Z].*\.$/);
        expect(line.length).toBeLessThanOrEqual(90);
      }
    }
  });
});
