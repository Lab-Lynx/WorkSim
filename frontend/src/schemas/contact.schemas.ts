import { z } from 'zod';

export const CONTACT_MESSAGE_MAX_LENGTH = 2000;

/** The keys are the topics that the server accepts (EP-65). */
export const CONTACT_TOPICS = {
  billing: 'Billing or payment problem',
  refund: 'Refund request',
  login: "Can't log in or verify my email",
  github: 'GitHub or repository problem',
  scoring: 'Mentor or score question',
  bug: 'Bug report',
  privacy: 'Privacy or data request',
  team: 'Cohort plan for a school or group',
  feedback: 'Feedback or idea',
  other: 'Something else',
} as const;
export type ContactTopic = keyof typeof CONTACT_TOPICS;

export const isContactTopic = (value: string | null): value is ContactTopic =>
  value !== null && Object.keys(CONTACT_TOPICS).includes(value);

const name = (label: string) =>
  z.string().trim().min(1, `Enter your ${label}`).max(80, 'Use at most 80 characters');

/** EP-65 */
export const contactSchema = z.object({
  firstName: name('first name'),
  lastName: name('last name'),
  email: z.string().trim().max(254).email('Enter a valid email address'),
  topic: z.string().refine(isContactTopic, 'Choose a topic'),
  message: z
    .string()
    .trim()
    .min(10, 'Write at least 10 characters')
    .max(CONTACT_MESSAGE_MAX_LENGTH, `Use at most ${CONTACT_MESSAGE_MAX_LENGTH} characters`),
  /** A hidden field. A person never fills it in, a bot often does. */
  website: z.string().optional(),
});

export type ContactInput = z.infer<typeof contactSchema>;
export type ContactFormValues = z.input<typeof contactSchema>;
