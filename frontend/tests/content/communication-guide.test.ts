import { describe, expect, it } from 'vitest';
import { COMMUNICATION_GUIDE } from '@/content/communication-guide';

describe('communication guide', () => {
  it('has the four sections, each with advice and two examples', () => {
    expect(COMMUNICATION_GUIDE.map(({ id }) => id)).toEqual([
      'asking-for-help',
      'pull-requests',
      'commit-messages',
      'review-comments',
    ]);
    for (const section of COMMUNICATION_GUIDE) {
      expect(section.do.length).toBeGreaterThan(0);
      expect(section.avoid.length).toBeGreaterThan(0);
      expect(section.weak.length).toBeLessThan(section.good.length);
    }
  });
});
