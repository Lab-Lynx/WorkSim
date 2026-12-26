import type { CreateContactInput } from '../../validators/contact.validators.js';
import { escapeHtml, type RenderedEmail } from '../payment/payment-result-email.js';

export type ContactEmailProps = Omit<CreateContactInput, 'website'>;

const TOPIC_LABELS: Record<ContactEmailProps['topic'], string> = {
  billing: 'Billing or payment',
  refund: 'Refund',
  login: 'Login or email',
  github: 'GitHub or repository',
  scoring: 'Mentor or score',
  bug: 'Bug',
  privacy: 'Privacy or data',
  team: 'Cohort or team plan',
  feedback: 'Feedback or idea',
  other: 'Something else',
};

/** Goes to the support team. Everything in it comes from a stranger, so the HTML is escaped. */
export const renderContactEmail = ({
  firstName,
  lastName,
  email,
  topic,
  message,
}: ContactEmailProps): RenderedEmail => {
  const name = `${firstName} ${lastName}`;
  const label = TOPIC_LABELS[topic];

  return {
    // No name here: the subject goes to the logs.
    subject: `[WorkSim contact] ${label}`,
    text: `Topic: ${label}\nFrom: ${name} <${email}>\n\n${message}\n\nAnswer this email to write to the sender.`,
    html: `<!DOCTYPE html>
<html lang="en">
<body style="font-family: Arial, sans-serif; color: #111827;">
  <p><strong>Topic:</strong> ${escapeHtml(label)}<br>
  <strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;</p>
  <p style="white-space: pre-wrap;">${escapeHtml(message)}</p>
  <p style="color: #6b7280; font-size: 12px;">Answer this email to write to the sender.</p>
</body>
</html>`,
  };
};
