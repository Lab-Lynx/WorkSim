import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import MentorCard from '@/features/tickets/components/MentorCard';

vi.mock('@/features/tickets/components/MentorPanel', () => ({ default: () => <p>panel</p> }));

describe('MentorCard', () => {
  it('says Online only when the mentor can answer', () => {
    const { rerender } = render(<MentorCard ticketId="t" mentor="enabled" />);
    expect(screen.getByText('Ask for direction, not the answer')).toBeInTheDocument();
    expect(screen.getByText('panel')).toBeInTheDocument();
    expect(screen.getByText('Online')).toBeInTheDocument();

    rerender(<MentorCard ticketId="t" mentor="unavailable_after_submit" />);
    expect(screen.queryByText('Online')).not.toBeInTheDocument();
  });
});
