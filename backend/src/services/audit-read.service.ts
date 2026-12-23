import { prisma } from '../config/db.js';
import type { AuditAction } from './audit.service.js';

export interface AuditLogItem {
  id: string;
  /** Null when the server did it, or when the admin no longer exists. */
  actor: { id: string; name: string | null } | null;
  action: string;
  targetType: string;
  targetId: string;
  note: string | null;
  createdAt: Date;
}

export interface ListAuditLogInput {
  action?: AuditAction;
  cursor?: string;
  limit: number;
}

/**
 * EP-50: newest first. The cursor is the ID of the last row on the page before.
 * The audit log is append-only (FR-76), so this file has no update or delete function (TC-77).
 */
export const listAuditLog = async ({
  action,
  cursor,
  limit,
}: ListAuditLogInput): Promise<{ items: AuditLogItem[]; nextCursor: string | null }> => {
  // One extra row tells us if there is a next page.
  const rows = await prisma.auditLog.findMany({
    where: { action },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    omit: { metadata: true },
  });
  const page = rows.slice(0, limit);

  // actorId is not a relation, so rows outlive the admin (DR-16).
  const actors = await prisma.user.findMany({
    where: { id: { in: page.flatMap((row) => row.actorId ?? []) } },
    select: { id: true, name: true },
  });
  const byId = new Map(actors.map((actor) => [actor.id, actor]));

  return {
    items: page.map(({ actorId, ...row }) => ({
      ...row,
      actor: (actorId && byId.get(actorId)) || null,
    })),
    nextCursor: rows.length > limit ? (page[page.length - 1]?.id ?? null) : null,
  };
};
