import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import StepConnector from '@/features/how-it-works/components/StepConnector';

describe('StepConnector', () => {
  it('renders a dashed path from right to left', () => {
    const { container } = render(<StepConnector fromSide="right" />);
    const path = container.querySelector('svg path');
    expect(path).toBeInTheDocument();
    expect(path?.getAttribute('d')).toMatch(/^M 748 0 .* L 228 140$/);
  });

  it('renders a dashed path from left to right', () => {
    const { container } = render(<StepConnector fromSide="left" />);
    const path = container.querySelector('svg path');
    expect(path).toBeInTheDocument();
    expect(path?.getAttribute('d')).toMatch(/^M 228 0 .* L 748 140$/);
  });
});
