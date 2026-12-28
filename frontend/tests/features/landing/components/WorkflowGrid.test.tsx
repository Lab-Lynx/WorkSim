import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { WORKFLOW } from '@/content/landing';
import WorkflowGrid from '@/features/landing/components/WorkflowGrid';

describe('WorkflowGrid', () => {
  it('renders all six workflow steps with consistent widget containers', () => {
    render(<WorkflowGrid />, { wrapper: MemoryRouter });

    for (const step of WORKFLOW.steps) {
      expect(screen.getByRole('heading', { name: step.title })).toBeInTheDocument();
    }

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(6);
    expect(screen.getByRole('link', { name: /find out how it works/i })).toHaveAttribute(
      'href',
      '/how-it-works'
    );
  });
});
