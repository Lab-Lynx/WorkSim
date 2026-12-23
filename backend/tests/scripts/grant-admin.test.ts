import { describe, it, expect, vi, beforeEach } from 'vitest';
import { grantAdmin } from '../../src/scripts/grant-admin.js';
import { prisma } from '../../src/config/db.js';
import * as auditService from '../../src/services/audit.service.js';

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn((fn) => (typeof fn === 'function' ? fn(prisma) : fn)),
  },
}));

vi.mock('../../src/services/audit.service.js', () => ({
  writeAuditLog: vi.fn().mockResolvedValue({ id: 'audit-grant-1' }),
  AUDIT_ACTIONS: {
    ADMIN_GRANT: 'admin.grant',
  },
}));

describe('grant-admin.ts (A-87, D-P12, FR-75)', () => {
  const mockUser = {
    id: 'user-to-admin-1',
    email: 'newadmin@worksim.et',
    name: 'New Admin',
    role: 'member',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sets role to admin and writes an admin.grant audit row for existing user', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(mockUser as never);
    vi.mocked(prisma.user.update).mockResolvedValue({
      ...mockUser,
      role: 'admin',
    } as never);

    const result = await grantAdmin({
      email: 'newadmin@worksim.et',
      actorId: 'maintainer-sys',
      note: 'Initial admin provisioning',
    });

    expect(result.success).toBe(true);
    expect(result.user.role).toBe('admin');
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-to-admin-1' },
      data: { role: 'admin' },
    });
    expect(auditService.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'admin.grant',
        targetType: 'user',
        targetId: 'user-to-admin-1',
        actorId: 'maintainer-sys',
      }),
      expect.anything(),
    );
  });

  it('refuses unknown users and does not grant role or write audit log', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    await expect(
      grantAdmin({
        email: 'unknown-user@worksim.et',
      }),
    ).rejects.toThrow(/not found/i);

    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(auditService.writeAuditLog).not.toHaveBeenCalled();
  });

  it('rejects empty or missing email', async () => {
    await expect(
      grantAdmin({
        email: '',
      }),
    ).rejects.toThrow();

    await expect(
      grantAdmin({
        email: '   ',
      }),
    ).rejects.toThrow();
  });
});
