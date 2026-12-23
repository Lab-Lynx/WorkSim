import { prisma } from '../config/db.js';

export interface CreateFeedbackInput {
  message: string;
  page?: string;
}

/** EP-55 (FR-106). The text is stored as it is. The page that shows it must escape it. */
export const createFeedback = async (
  userId: string,
  { message, page }: CreateFeedbackInput,
): Promise<void> => {
  await prisma.feedbackMessage.create({ data: { userId, message, page: page || null } });
};

export interface FeedbackItem {
  id: string;
  user: { id: string; email: string } | null;
  page: string | null;
  message: string;
  createdAt: Date;
}

export interface ListFeedbackInput {
  cursor?: string;
  limit: number;
}

/** EP-57: newest first. The cursor is the ID of the last message on the page before. */
export const listFeedback = async ({
  cursor,
  limit,
}: ListFeedbackInput): Promise<{ items: FeedbackItem[]; nextCursor: string | null }> => {
  // One extra row tells us if there is a next page.
  const rows = await prisma.feedbackMessage.findMany({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const page = rows.slice(0, limit);

  // userId is not a relation, so a message outlives its user (DR-22).
  const users = await prisma.user.findMany({
    where: { id: { in: page.flatMap((row) => row.userId ?? []) } },
    select: { id: true, email: true },
  });
  const byId = new Map(users.map((user) => [user.id, user]));

  return {
    items: page.map(({ id, userId, page: pageName, message, createdAt }) => ({
      id,
      user: (userId && byId.get(userId)) || null,
      page: pageName,
      message,
      createdAt,
    })),
    nextCursor: rows.length > limit ? (page[page.length - 1]?.id ?? null) : null,
  };
};
