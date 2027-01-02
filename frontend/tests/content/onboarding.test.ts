import { describe, expect, it } from 'vitest';
import { EXPLAINERS } from '@/content/explainers';
import { SETUP_REPO_NOTE, WORKFLOW_PRIMER } from '@/content/onboarding';

describe('onboarding content', () => {
  it('walks the primer through the loop of one ticket, in order', () => {
    expect(WORKFLOW_PRIMER.topics).toEqual(['branch', 'pull-request', 'ci', 'code-review']);
  });

  it('names only words the explainers define, so the wording never drifts', () => {
    for (const topic of WORKFLOW_PRIMER.topics) {
      expect(EXPLAINERS[topic]).toBeDefined();
    }
  });

  it('keeps the repository advice to a few plain sentences', () => {
    expect(SETUP_REPO_NOTE.lines.length).toBeGreaterThan(0);
    for (const line of SETUP_REPO_NOTE.lines) {
      expect(line).toMatch(/^[A-Z].*\.$/);
      expect(line.length).toBeLessThanOrEqual(260);
    }
  });
});
