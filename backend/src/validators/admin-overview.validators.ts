import { z } from 'zod';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** A date (2026-11-01) or a time (2026-11-01T08:00:00Z). A date in `to` includes that whole day. */
const limit = (end: 'from' | 'to') =>
  z
    .union([z.iso.date(), z.iso.datetime({ offset: true })], {
      error: `${end} must be a date like 2026-11-01`,
    })
    .transform((value) =>
      end === 'to' && DATE_ONLY.test(value) ? new Date(`${value}T23:59:59.999Z`) : new Date(value),
    )
    .optional();

/** EP-40 */
export const adminOverviewSchema = z.object({
  query: z
    .object({ from: limit('from'), to: limit('to') })
    .refine(({ from, to }) => !from || from < (to ?? new Date()), {
      message: 'from must be before to',
      path: ['from'],
    })
    .refine(
      ({ from, to }) =>
        !from || (to ?? new Date()).getTime() - from.getTime() <= MAX_RANGE_DAYS * DAY_MS,
      { message: `The range can be at most ${MAX_RANGE_DAYS} days`, path: ['from'] },
    ),
});

export type AdminOverviewQuery = z.infer<typeof adminOverviewSchema>['query'];
