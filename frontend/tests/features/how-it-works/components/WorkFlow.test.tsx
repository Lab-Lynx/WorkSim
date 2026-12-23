import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WORK_FLOW } from '@/content/how-it-works';
import WorkFlow from '@/features/how-it-works/components/WorkFlow';

describe('WorkFlow', () => {
  it('links each box to its explanation', () => {
    render(<WorkFlow />);
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(
      WORK_FLOW.map(({ topic }) => `#${topic}`)
    );
  });
});
