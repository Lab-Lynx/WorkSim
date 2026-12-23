import type { SubmissionListItem } from '@/types';

/** One item for each ticket: its last attempt. The order of the server (newest first) stays. */
export function latestByTicket(items: SubmissionListItem[]): SubmissionListItem[] {
  const latest = new Map<string, SubmissionListItem>();
  for (const item of items) {
    const known = latest.get(item.ticket.id);
    if (!known || item.attempt > known.attempt) latest.set(item.ticket.id, item);
  }
  return [...latest.values()];
}
