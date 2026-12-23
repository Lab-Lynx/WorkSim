import { describe, expect, it } from 'vitest';
import { latestByTicket } from '@/features/submissions/lib/latest-by-ticket';
import type { SubmissionListItem } from '@/types';

const item = (ticketId: string, attempt: 1 | 2) =>
  ({ id: `${ticketId}-${attempt}`, attempt, ticket: { id: ticketId } }) as SubmissionListItem;

describe('latestByTicket', () => {
  it('keeps the last attempt of each ticket in the same order', () => {
    const items = [item('b', 1), item('a', 1), item('a', 2), item('c', 1)];
    expect(latestByTicket(items).map(({ id }) => id)).toEqual(['b-1', 'a-2', 'c-1']);
  });
});
