import { z } from 'zod';
import { starterTemplateSchema } from './github.validators.js';

const ticketIdParam = z.object({
  ticketId: z.string().uuid('ticketId must be a valid UUID'),
});

/** EP-23 — POST /tickets. Without a track the server uses the one of the last ticket. */
export const assignTicketSchema = z.object({
  body: z.object({ starterTemplate: starterTemplateSchema.optional() }).optional(),
});

export type AssignTicketInput = NonNullable<z.infer<typeof assignTicketSchema>['body']>;

/** EP-25 — GET /tickets/:ticketId */
export const getTicketParamsSchema = z.object({
  params: ticketIdParam,
});

/** EP-26 — POST /tickets/:ticketId/start */
export const startTicketParamsSchema = z.object({
  params: ticketIdParam,
});

/** EP-27 — POST /tickets/:ticketId/abandon */
export const abandonTicketParamsSchema = z.object({
  params: ticketIdParam,
});
