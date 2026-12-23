import { Prisma, TicketStatus } from '@prisma/client';
import { prisma } from '../config/db.js';
import { HTTP_STATUS } from '../constants/index.js';
import type { TicketContent } from '../types/domain.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import { AUDIT_ACTIONS, writeAuditLog, type AuditLogDbClient } from './audit.service.js';
import { getIntegrityFlags } from './integrity-flags.service.js';

const USER_NOT_FOUND = 'User not found';

export type TicketCounts = Record<TicketStatus, number>;

/** Named fields only, so a new column such as a hash can never reach the admin page by accident. */
const summarySelect = () =>
  ({
    id: true,
    name: true,
    email: true,
    role: true,
    emailVerifiedAt: true,
    disabledAt: true,
    // The active pass, by the same rule as getActivePassEnd.
    subscriptions: {
      where: { currentPeriodEnd: { gt: new Date() } },
      orderBy: { currentPeriodEnd: 'desc' },
      take: 1,
      select: { currentPeriodEnd: true },
    },
    certificate: { select: { id: true, publicId: true, issuedAt: true, revokedAt: true } },
  }) satisfies Prisma.UserSelect;

export type AdminUserSummary = Prisma.UserGetPayload<{
  select: ReturnType<typeof summarySelect>;
}> & { ticketCounts: TicketCounts };

const countTickets = async (userIds: string[]): Promise<(userId: string) => TicketCounts> => {
  const groups = await prisma.ticket.groupBy({
    by: ['userId', 'status'],
    where: { userId: { in: userIds } },
    _count: { _all: true },
  });
  const counts = new Map(groups.map((g) => [`${g.userId} ${g.status}`, g._count._all]));
  return (userId) =>
    Object.fromEntries(
      Object.values(TicketStatus).map((status) => [status, counts.get(`${userId} ${status}`) ?? 0]),
    ) as TicketCounts;
};

/** Prisma sends the text as a parameter, but leaves % and _ as wildcards. The admin means the character. */
const contains = (text: string): Prisma.StringFilter => ({
  contains: text.replace(/[\\%_]/g, '\\$&'),
  mode: 'insensitive',
});

export interface ListUsersInput {
  q?: string;
  cursor?: string;
  limit: number;
}

/** EP-45: newest first. The cursor is the ID of the last user on the page before. */
export const listUsers = async ({
  q,
  cursor,
  limit,
}: ListUsersInput): Promise<{ items: AdminUserSummary[]; nextCursor: string | null }> => {
  // One extra row tells us if there is a next page.
  const rows = await prisma.user.findMany({
    where: q ? { OR: [{ email: contains(q) }, { name: contains(q) }] } : {},
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: summarySelect(),
  });
  const users = rows.slice(0, limit);
  const countsOf = await countTickets(users.map((user) => user.id));
  return {
    items: users.map((user) => ({ ...user, ticketCounts: countsOf(user.id) })),
    nextCursor: rows.length > limit ? (users[users.length - 1]?.id ?? null) : null,
  };
};

/** EP-46 */
export const getUserDetail = async (userId: string) => {
  const [user, countsOf, integrityFlags] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...summarySelect(),
        disabledReason: true,
        payments: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] },
        tickets: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: {
            id: true,
            templateKey: true,
            status: true,
            content: true,
            submissions: {
              where: { attempt: 2 },
              select: { evaluation: { select: { totalScore: true } } },
            },
          },
        },
      },
    }),
    countTickets([userId]),
    getIntegrityFlags(userId),
  ]);
  if (!user) throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_NOT_FOUND);

  const tickets = user.tickets.map(({ id, templateKey, status, content, submissions }) => ({
    id,
    templateKey,
    status,
    tier: (content as Partial<TicketContent> | null)?.tier ?? null,
    // Final means: the ticket is done and attempt 2 has a score, as in the experience profile.
    finalScore:
      status === TicketStatus.done ? (submissions[0]?.evaluation?.totalScore ?? null) : null,
  }));
  const scores = tickets.flatMap((ticket) => ticket.finalScore ?? []);

  return {
    ...user,
    ticketCounts: countsOf(userId),
    tickets,
    averageScore: scores.length ? Prisma.Decimal.sum(...scores).div(scores.length) : null,
    integrityFlags,
  };
};
export type AdminUserDetail = Awaited<ReturnType<typeof getUserDetail>>;

/** Only the first of two equal requests changes the user, so there is one audit row for each change. */
const assertChanged = async (
  tx: Prisma.TransactionClient,
  userId: string,
  changedRows: number,
  message: string,
): Promise<void> => {
  if (changedRows === 1) return;
  if (!(await tx.user.findUnique({ where: { id: userId }, select: { id: true } }))) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_NOT_FOUND);
  }
  throw new ApiError(HTTP_STATUS.CONFLICT, message, API_ERROR_CODES.ALREADY_DECIDED);
};

/** EP-47: the block, the end of all sessions and the audit row are saved together or not at all. */
export const disableUser = async (
  adminId: string,
  userId: string,
  reason: string,
): Promise<void> => {
  if (adminId === userId) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'You cannot disable your own account');
  }
  await prisma.$transaction(async (tx) => {
    const now = new Date();
    const { count } = await tx.user.updateMany({
      where: { id: userId, disabledAt: null },
      data: { disabledAt: now, disabledReason: reason },
    });
    await assertChanged(tx, userId, count, 'This user is already disabled');
    await tx.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    });
    await writeAuditLog(
      {
        actorId: adminId,
        action: AUDIT_ACTIONS.USER_DISABLE,
        targetType: 'user',
        targetId: userId,
        note: reason,
      },
      tx as unknown as AuditLogDbClient,
    );
  });
};

/** EP-48. Old sessions stay ended, so the user signs in again. */
export const enableUser = async (
  adminId: string,
  userId: string,
  reason?: string,
): Promise<void> => {
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.user.updateMany({
      where: { id: userId, disabledAt: { not: null } },
      data: { disabledAt: null, disabledReason: null },
    });
    await assertChanged(tx, userId, count, 'This user is not disabled');
    // A login at the same moment as the block can leave a session behind. End it before access returns.
    await tx.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await writeAuditLog(
      {
        actorId: adminId,
        action: AUDIT_ACTIONS.USER_ENABLE,
        targetType: 'user',
        targetId: userId,
        note: reason,
      },
      tx as unknown as AuditLogDbClient,
    );
  });
};
