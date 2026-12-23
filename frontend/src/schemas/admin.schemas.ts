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
