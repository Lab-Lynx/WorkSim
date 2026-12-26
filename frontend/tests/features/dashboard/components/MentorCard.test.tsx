import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import MentorCard from '@/features/dashboard/components/MentorCard';

describe('MentorCard', () => {
  it('opens the mentor of the current ticket', () => {
    render(<MentorCard ticketId="t1" />, { wrapper: MemoryRouter });
    expect(screen.getByRole('link', { name: 'Ask mentor' })).toHaveAttribute(
      'href',
      '/tickets/t1?tab=mentor'
    );
  });

  it('has no link without a ticket', () => {
    render(<MentorCard ticketId={null} />, { wrapper: MemoryRouter });
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(/get a ticket first/i)).toBeInTheDocument();
  });
});
