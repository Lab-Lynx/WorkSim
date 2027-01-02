import { prisma } from '../config/db.js';
import ApiError from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/index.js';

export const AUDIT_ACTIONS = {
  PAYMENT_APPROVE: 'payment.approve',
  PAYMENT_REJECT: 'payment.reject',
  PAYMENT_REVERIFY: 'payment.reverify',
  USER_DISABLE: 'user.disable',
  USER_ENABLE: 'user.enable',
  CERTIFICATE_REVOKE: 'certificate.revoke',
  ADMIN_GRANT: 'admin.grant',
} as const;

export type AuditAction =
  | (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS]
  | (string & {});

export interface WriteAuditLogParams {
  actorId?: string | null;
  action: AuditAction;
  targetType: string;
  targetId: string;
  note?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface AuditLogRow {
  id: string;
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  note: string | null;
  metadata?: unknown;
  createdAt: Date;
}

export type AuditLogDbClient = {
  auditLog: {
    create: (args: {
      data: {
        actorId: string | null;
        action: string;
        targetType: string;
        targetId: string;
        note: string | null;
        metadata?: unknown;
      };
    }) => Promise<AuditLogRow>;
  };
};

/**
 * Doc 14 §14.2 / FR-76 / TC-76 / TC-77:
 * Helper for audit rows so every admin write is logged the same way.
 * Append-only: this service intentionally exposes NO update or delete function.
 * Accepts an optional transaction client (`tx`) so the audit row commits atomically
 * with the administrative action it records.
 */
export async function writeAuditLog(
  params: WriteAuditLogParams,
  client?: AuditLogDbClient,
): Promise<AuditLogRow> {
  const { actorId, action, targetType, targetId, note, metadata } = params;

  if (!action || typeof action !== 'string' || action.trim() === '') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Audit log action is required');
  }

  if (!targetType || typeof targetType !== 'string' || targetType.trim() === '') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Audit log targetType is required');
  }

  if (!targetId || typeof targetId !== 'string' || targetId.trim() === '') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Audit log targetId is required');
  }

  const db = (client ?? prisma) as unknown as AuditLogDbClient;

  return db.auditLog.create({
    data: {
      actorId: actorId ?? null,
      action: action.trim(),
      targetType: targetType.trim(),
      targetId: targetId.trim(),
      note: note ?? null,
      metadata: metadata !== undefined ? metadata : undefined,
    },
  });
}

export default {
  writeAuditLog,
  AUDIT_ACTIONS,
};
