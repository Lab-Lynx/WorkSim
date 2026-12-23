import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ExplainerPopover from '@/features/explainers/components/ExplainerPopover';

describe('ExplainerPopover', () => {
  it('opens, and Escape closes it and gives the focus back', async () => {
    render(<ExplainerPopover topic="pull-request" />);
    const button = screen.getByRole('button', { name: 'What is this: Pull request' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    button.focus();
    fireEvent.click(button);
    const popover = await screen.findByRole('dialog', { name: 'Pull request' });
    expect(popover).toHaveTextContent('Open one when you are ready. We check it.');

    fireEvent.keyDown(popover, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(button).toHaveFocus());
  });
});
