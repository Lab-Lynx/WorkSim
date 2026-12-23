import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ContactForm from '@/features/contact/components/ContactForm';
import { ApiError } from '@/lib/api/errors';
import { renderAdmin } from '../../../helpers/admin';

const values = {
  'First name': 'Abeba',
  'Last name': 'Tesfaye',
  Email: 'abeba@example.com',
  'How can we help you?': 'bug',
  Message: 'The page is empty on my phone.',
};
const fill = (change: Partial<typeof values> = {}) => {
  for (const [label, value] of Object.entries({ ...values, ...change }))
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
const POST = 'POST /public/contact';

describe('ContactForm', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sends the message, says so, and can start again with an empty form', async () => {
    const { sent } = renderAdmin(<ContactForm />, { [POST]: () => ({ received: true }) });
    fill();
    submit();
    expect(await screen.findByText('Message sent')).toBeInTheDocument();
    expect(sent('POST')[0]?.[2]?.body).toEqual({
      firstName: 'Abeba',
      lastName: 'Tesfaye',
      email: 'abeba@example.com',
      topic: 'bug',
      message: values.Message,
      website: '',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send another message' }));
    expect(screen.getByLabelText('Message')).toHaveValue('');
  });

  it('shows what is missing, and sends nothing', async () => {
    const { sent } = renderAdmin(<ContactForm />);
    submit();
    expect(await screen.findByText('Choose a topic')).toBeInTheDocument();
    expect(screen.getAllByRole('alert')).toHaveLength(5);
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'Enter a valid email address'
    );
    expect(sent('POST')).toHaveLength(0);
  });

  it('chooses the topic from the address, and ignores a wrong one', () => {
    renderAdmin(<ContactForm />, {}, { route: '/contact?topic=team' });
    expect(screen.getByLabelText('How can we help you?')).toHaveValue('team');
  });

  it('starts without a topic when the address has a wrong one', () => {
    renderAdmin(<ContactForm />, {}, { route: '/contact?topic=nothing' });
    expect(screen.getByLabelText('How can we help you?')).toHaveValue('');
  });

  it.each([
    [new ApiError(429, 'Too many messages. Please try again in one hour.', 'api'), /in one hour/],
    [new ApiError(500, 'db secret', 'api'), /could not send your message/],
  ])('keeps the text after an error (%#)', async (error, message) => {
    renderAdmin(<ContactForm />, {
      [POST]: () => {
        throw error;
      },
    });
    fill();
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByLabelText('Message')).toHaveValue(values.Message);
  });

  it('shows a field error from the server at the field', async () => {
    renderAdmin(<ContactForm />, {
      [POST]: () => {
        throw new ApiError(400, 'Validation error', 'api', ['body.email: email is not valid']);
      },
    });
    fill();
    submit();
    await waitFor(() =>
      expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('email is not valid')
    );
  });

  it('hides the trap field from people', () => {
    renderAdmin(<ContactForm />);
    expect(screen.queryByRole('textbox', { name: /leave this empty/i })).not.toBeInTheDocument();
  });
});
