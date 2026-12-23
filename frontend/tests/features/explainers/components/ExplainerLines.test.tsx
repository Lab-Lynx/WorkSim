import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ExplainerLines from '@/features/explainers/components/ExplainerLines';
import { EXPLAINERS } from '@/content/explainers';

describe('ExplainerLines', () => {
  it('shows the three lines', () => {
    render(<ExplainerLines explainer={EXPLAINERS.commit} />);
    const lines = screen.getAllByRole('definition').map((line) => line.textContent);
    const { whatItIs, onWorkSim, atWork } = EXPLAINERS.commit;
    expect(lines).toEqual([whatItIs, onWorkSim, atWork]);
  });
});
