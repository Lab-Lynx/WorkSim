import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PageHeading from '@/components/common/PageHeading';

describe('PageHeading', () => {
  it('is the main heading and can take the focus after a page change', () => {
    render(<PageHeading description="Your pass and payments.">Billing</PageHeading>);

    const heading = screen.getByRole('heading', { level: 1, name: 'Billing' });
    heading.focus();
    expect(heading).toHaveFocus();
    expect(screen.getByText('Your pass and payments.')).toBeInTheDocument();
  });
});
