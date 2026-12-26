import { useCursorPages } from '@/hooks/useCursorPages';
import { queryKeys } from '@/lib/query-keys';
import type { AuditLogEntry } from '@/types';

/** The actions that the backend writes (AUDIT_ACTIONS in the backend). */
export const AUDIT_ACTIONS = [
  'payment.approve',
  'payment.reject',
  'user.disable',
  'user.enable',
  'certificate.revoke',
  'admin.grant',
] as const;

/** EP-50. An empty action shows everything. */
export const useAuditLog = (action = '') =>
  useCursorPages<AuditLogEntry>(queryKeys.admin.auditLog(action), '/admin/audit-log', {
    action: action || undefined,
  });
