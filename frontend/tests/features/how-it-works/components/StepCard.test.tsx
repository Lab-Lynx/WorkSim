import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HOW_IT_WORKS_STEPS } from '@/content/how-it-works';
import StepCard from '@/features/how-it-works/components/StepCard';

describe('StepCard', () => {
  it('shows the number, the text, the note and the preview', () => {
    const step = HOW_IT_WORKS_STEPS[0];
    render(
      <ol>
        <StepCard step={step} number={1} />
      </ol>
    );
    expect(screen.getByText('Step 1:')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: step.title })).toBeInTheDocument();
    expect(screen.getByText('You will need')).toBeInTheDocument();
    expect(screen.getByText('Django')).toBeInTheDocument();
  });
});
