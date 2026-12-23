import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FeedbackButton from '@/features/feedback/components/FeedbackButton';
import { renderAdmin } from '../../../helpers/admin';

describe('FeedbackButton', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens an empty form every time, also from the narrow menu', async () => {
    renderAdmin(<FeedbackButton collapsed />);
    const open = () => fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }));
    open();
    fireEvent.change(screen.getByLabelText('Your message'), { target: { value: 'Half a text' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    open();
    expect(screen.getByLabelText('Your message')).toHaveValue('');
  });
});
