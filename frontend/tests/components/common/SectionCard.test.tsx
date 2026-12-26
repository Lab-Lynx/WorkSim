import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SectionCard from '@/components/common/SectionCard';

describe('SectionCard', () => {
  it('is a region with a heading of the same name', () => {
    render(<SectionCard title="Sessions">Text</SectionCard>);
    expect(screen.getByRole('region', { name: 'Sessions' })).toHaveTextContent('Text');
    expect(screen.getByRole('heading', { level: 2, name: 'Sessions' })).toBeInTheDocument();
  });
});
