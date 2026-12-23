import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FeedbackDialog from '@/features/feedback/components/FeedbackDialog';
import { ApiError } from '@/lib/api/errors';
import { useToastStore } from '@/store/toast.store';
import { renderAdmin } from '../../../helpers/admin';

const setup = (answer: () => unknown) => {
  const onClose = vi.fn();
  const { sent } = renderAdmin(
    <FeedbackDialog onClose={onClose} />,
    { 'POST /feedback': answer },
    { route: '/billing?x=1' }
  );
  return { onClose, sent };
};
const send = (message: string) => {
  fireEvent.change(screen.getByLabelText('Your message'), { target: { value: message } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
};

describe('FeedbackDialog', () => {
  const push = vi.fn();
  beforeEach(() => vi.spyOn(useToastStore, 'getState').mockReturnValue({ push } as never));
  afterEach(() => vi.restoreAllMocks());

  it('sends the message with the page, and says thank you', async () => {
    const { onClose, sent } = setup(() => ({ received: true }));
    send('  I like it  ');
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sent('POST')).toEqual([
      ['POST', '/feedback', { body: { message: 'I like it', page: '/billing' } }],
    ]);
    expect(push).toHaveBeenCalledWith('success', expect.stringContaining('Thank you'));
  });

  it.each([
    ['   ', 'Write a message first'],
    ['a'.repeat(2001), 'Use at most 2000 characters'],
  ])('does not send a wrong message %#', (message, error) => {
    const { sent } = setup(() => null);
    send(message);
    expect(screen.getByLabelText('Your message')).toHaveAccessibleDescription(error);
    expect(sent('POST')).toHaveLength(0);
  });

  it('explains the limit and keeps the text', async () => {
    const { onClose } = setup(() => {
      throw new ApiError(429, 'Too many', 'api');
    });
    send('One more');
    expect(await screen.findByRole('alert')).toHaveTextContent('try again in one hour');
    expect(screen.getByLabelText('Your message')).toHaveValue('One more');
    expect(onClose).not.toHaveBeenCalled();
  });
});
