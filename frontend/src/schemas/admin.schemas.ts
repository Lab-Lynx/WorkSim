import { z } from 'zod';

const reason = z
  .string()
  .trim()
  .min(5, 'Write a reason of at least 5 characters')
  .max(500, 'Use at most 500 characters');

/** Reject a payment, disable a user, revoke a certificate (EP-44, EP-47, EP-49). */
export const reasonSchema = z.object({ reason });

/** Approve a payment (EP-43). The note is optional. */
export const approveNoteSchema = z.object({
  note: z.string().trim().max(500, 'Use at most 500 characters').optional(),
});

export type ReasonInput = z.infer<typeof reasonSchema>;
export type ApproveNoteInput = z.infer<typeof approveNoteSchema>;

/**
 * The fields of a receiving account an admin fills in (EP-P2, EP-P3). The lengths are the ones the
 * server enforces. The bank is not here: it comes from a list, so it cannot be typed wrong, and
 * `kind` is never sent at all.
 */
export const payeeAccountSchema = z.object({
  value: z
    .string()
    .trim()
    .min(1, 'Write the number money is sent to')
    .max(64, 'Use at most 64 characters'),
  holderName: z
    .string()
    .trim()
    .min(1, 'Write the name on the account')
    .max(120, 'Use at most 120 characters'),
  label: z.string().trim().max(60, 'Use at most 60 characters'),
  enabled: z.boolean(),
});

export type PayeeAccountInput = z.infer<typeof payeeAccountSchema>;
export type PayeeAccountErrors = Partial<Record<keyof PayeeAccountInput, string>>;

/** A new account starts empty, and on: an admin adds one to take money with it. */
export const emptyPayeeAccount: PayeeAccountInput = {
  value: '',
  holderName: '',
  label: '',
  enabled: true,
};

/** One message for each field that did not pass, in the shape the form shows. */
export const payeeAccountErrors = (error: z.ZodError): PayeeAccountErrors =>
  Object.fromEntries(error.issues.map((issue) => [String(issue.path[0]), issue.message]));
