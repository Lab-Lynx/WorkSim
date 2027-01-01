import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HOW_IT_WORKS_STEPS } from '@/content/how-it-works';
import StepCard from '@/features/how-it-works/components/StepCard';

describe('StepCard', () => {
  it('shows the number, the text, the note and the preview', () => {
    const step = HOW_IT_WORKS_STEPS[0];
    const { container } = render(
      <ol>
        <StepCard step={step} number={1} hasConnector />
      </ol>
    );
    expect(screen.getByText('Step 1:')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: step.title })).toBeInTheDocument();
    expect(screen.getByText('You will need')).toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText('Node.js / Express')).toBeInTheDocument();
    expect(container.querySelector('svg path')).toBeInTheDocument();
  });

  it('omits the connector when hasConnector is false', () => {
    const step = HOW_IT_WORKS_STEPS[6];
    const { container } = render(
      <ol>
        <StepCard step={step} number={7} />
      </ol>
    );
    expect(screen.getByText('96%')).toBeInTheDocument();
    expect(container.querySelector('svg path')).not.toBeInTheDocument();
  });
});
