import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as auditService from '../../src/services/audit.service.js';
import { prisma } from '../../src/config/db.js';

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    auditLog: {
      create: vi.fn(),
    },
  },
}));

describe('audit.service — writeAuditLog (Doc 14 §14.2, FR-76, TC-76, TC-77)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exposes writeAuditLog and no update or delete functions (TC-77)', () => {
    expect(auditService.writeAuditLog).toBeDefined();
    expect((auditService as Record<string, unknown>).updateAuditLog).toBeUndefined();
    expect((auditService as Record<string, unknown>).deleteAuditLog).toBeUndefined();
    expect((auditService as Record<string, unknown>).removeAuditLog).toBeUndefined();
    expect((auditService as Record<string, unknown>).editAuditLog).toBeUndefined();
  });

  it('writes an audit row with all fields to default prisma client (TC-76)', async () => {
    const mockCreated = {
      id: 'audit-1',
      actorId: 'admin-123',
      action: 'payment.approve',
      targetType: 'payment',
      targetId: 'pay-456',
      note: 'Verified CBE receipt',
      metadata: { amount: 500 },
      createdAt: new Date(),
    };

    vi.mocked((prisma as unknown as { auditLog: { create: typeof vi.fn } }).auditLog.create).mockResolvedValue(
      mockCreated,
    );

    const result = await auditService.writeAuditLog({
      actorId: 'admin-123',
      action: 'payment.approve',
      targetType: 'payment',
      targetId: 'pay-456',
      note: 'Verified CBE receipt',
      metadata: { amount: 500 },
    });

    expect(
      (prisma as unknown as { auditLog: { create: typeof vi.fn } }).auditLog.create,
    ).toHaveBeenCalledWith({
      data: {
        actorId: 'admin-123',
        action: 'payment.approve',
        targetType: 'payment',
        targetId: 'pay-456',
        note: 'Verified CBE receipt',
        metadata: { amount: 500 },
      },
    });
    expect(result).toEqual(mockCreated);
  });

  it('accepts and uses a transaction client (tx) when provided', async () => {
    const txMock = {
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-tx-1' }),
      },
    };

    const result = await auditService.writeAuditLog(
      {
        actorId: 'admin-456',
        action: 'user.disable',
        targetType: 'user',
        targetId: 'user-789',
        note: 'Violated terms',
      },
      txMock as never,
    );

    expect(txMock.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: 'admin-456',
        action: 'user.disable',
        targetType: 'user',
        targetId: 'user-789',
        note: 'Violated terms',
        metadata: undefined,
      },
    });
    expect(result).toEqual({ id: 'audit-tx-1' });
    expect(
      (prisma as unknown as { auditLog: { create: typeof vi.fn } }).auditLog.create,
    ).not.toHaveBeenCalled();
  });

  it('handles optional fields when actorId, note, and metadata are omitted', async () => {
    vi.mocked((prisma as unknown as { auditLog: { create: typeof vi.fn } }).auditLog.create).mockResolvedValue({
      id: 'audit-system',
    });

    await auditService.writeAuditLog({
      action: 'certificate.revoke',
      targetType: 'certificate',
      targetId: 'cert-101',
    });

    expect(
      (prisma as unknown as { auditLog: { create: typeof vi.fn } }).auditLog.create,
    ).toHaveBeenCalledWith({
      data: {
        actorId: null,
        action: 'certificate.revoke',
        targetType: 'certificate',
        targetId: 'cert-101',
        note: null,
        metadata: undefined,
      },
    });
  });

  it('rejects when required fields are missing', async () => {
    await expect(
      auditService.writeAuditLog({
        action: '',
        targetType: 'user',
        targetId: 'u-1',
      }),
    ).rejects.toThrow();

    await expect(
      auditService.writeAuditLog({
        action: 'user.enable',
        targetType: '',
        targetId: 'u-1',
      }),
    ).rejects.toThrow();

    await expect(
      auditService.writeAuditLog({
        action: 'user.enable',
        targetType: 'user',
        targetId: '',
      }),
    ).rejects.toThrow();
  });

  it('exports standard audit action constants', () => {
    expect(auditService.AUDIT_ACTIONS).toBeDefined();
    expect(auditService.AUDIT_ACTIONS.PAYMENT_APPROVE).toBe('payment.approve');
    expect(auditService.AUDIT_ACTIONS.PAYMENT_REJECT).toBe('payment.reject');
    expect(auditService.AUDIT_ACTIONS.USER_DISABLE).toBe('user.disable');
    expect(auditService.AUDIT_ACTIONS.USER_ENABLE).toBe('user.enable');
    expect(auditService.AUDIT_ACTIONS.CERTIFICATE_REVOKE).toBe('certificate.revoke');
    expect(auditService.AUDIT_ACTIONS.ADMIN_GRANT).toBe('admin.grant');
  });
});
