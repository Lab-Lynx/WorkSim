import { describe, expect, it } from 'vitest';
import { AUDIT_LABELS, PAYMENT_STATUS_LABELS } from '@/features/admin/components/labels';
import { AUDIT_ACTIONS } from '@/features/admin/hooks/useAuditLog';

describe('admin labels', () => {
  it('has words for every audit action', () => {
    expect(Object.keys(AUDIT_LABELS).sort()).toEqual([...AUDIT_ACTIONS].sort());
  });

  it('starts the payment filter with the payments that wait', () => {
    expect(Object.keys(PAYMENT_STATUS_LABELS)[0]).toBe('under_review');
  });
});
