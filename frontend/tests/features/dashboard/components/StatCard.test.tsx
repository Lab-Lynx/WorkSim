import { render, screen } from '@testing-library/react';
import { Trophy } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import StatCard from '@/features/dashboard/components/StatCard';

describe('StatCard', () => {
  it('shows a named number with its hint', () => {
    render(<StatCard icon={Trophy} label="Tickets completed" value="3" hint="Work samples" />);

    expect(screen.getByRole('heading', { name: 'Tickets completed' })).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('Work samples')).toBeInTheDocument();
  });
});
