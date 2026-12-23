import { z } from 'zod';
import { stripControlCharacters } from '../lib/ai/untrusted-text.js';
import { AUDIT_ACTIONS } from '../services/audit.service.js';

/** Postgres answers a null character with an error, so control characters are removed first. */
const text = (message?: string) => z.string({ message }).overwrite(stripControlCharacters).trim();

const page = {
  cursor: z.string().uuid('cursor must be a valid UUID').optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};
const userIdParam = z.object({ userId: z.string().uuid('userId must be a valid UUID') });

/** EP-45. An empty q means no filter. */
export const listUsersSchema = z.object({
  query: z.object({ q: text().max(100).optional(), ...page }),
});
export type ListUsersQuery = z.infer<typeof listUsersSchema>['query'];

/** EP-46 */
export const adminUserParamsSchema = z.object({ params: userIdParam });

/** EP-47 */
export const disableUserSchema = z.object({
  params: userIdParam,
  body: z.object(
    { reason: text('reason is required').min(5).max(500) },
    { message: 'reason is required' },
  ),
});

/** EP-48. The body is optional. */
export const enableUserSchema = z.object({
  params: userIdParam,
  body: z.object({ reason: text().min(5).max(500).optional() }).default({}),
});

/** EP-50 */
export const listAuditLogSchema = z.object({
  query: z.object({ action: z.enum(AUDIT_ACTIONS).optional(), ...page }),
});
export type ListAuditLogQuery = z.infer<typeof listAuditLogSchema>['query'];
