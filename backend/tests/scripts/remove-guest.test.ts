import { describe, it, expect, vi, beforeEach } from 'vitest';
import { removeGuest } from '../../src/scripts/remove-guest.js';
import { prisma } from '../../src/config/db.js';

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    refreshToken: {
      count: vi.fn(),
      deleteMany: vi.fn(),
    },
    emailVerificationToken: {
      count: vi.fn(),
      deleteMany: vi.fn(),
    },
    passwordResetToken: {
      count: vi.fn(),
      deleteMany: vi.fn(),
    },
    payment: {
      count: vi.fn(),
      deleteMany: vi.fn(),
    },
    ticket: {
      count: vi.fn(),
      deleteMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

describe('remove-guest.ts (Doc 17 TC-05, TC-06, TC-07, FR-55, A-94)', () => {
  const mockGuestUser = {
    id: 'guest-uuid-1',
    name: 'Guest',
    email: 'guest@example.com',
    role: 'member',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('TC-05: default mode lists what would be deleted and deletes nothing (dry-run)', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(mockGuestUser as never);
    vi.mocked(prisma.refreshToken.count).mockResolvedValue(2 as never);
    vi.mocked(prisma.payment.count).mockResolvedValue(1 as never);
    vi.mocked(prisma.ticket.count).mockResolvedValue(3 as never);

    const result = await removeGuest({
      email: 'guest@example.com',
      confirm: false,
    });

    expect(result.dryRun).toBe(true);
    expect(result.user).toEqual({
      id: 'guest-uuid-1',
      email: 'guest@example.com',
      name: 'Guest',
    });
    expect(result.counts.refreshTokens).toBe(2);
    expect(result.counts.payments).toBe(1);
    expect(result.counts.tickets).toBe(3);

    // Verify NO mutations were performed
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.user.delete).not.toHaveBeenCalled();
    expect(prisma.refreshToken.deleteMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('TC-06: with confirm flag, rotates password and deletes guest user and related rows', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(mockGuestUser as never);
    vi.mocked(prisma.refreshToken.count).mockResolvedValue(1 as never);
    vi.mocked(prisma.payment.count).mockResolvedValue(0 as never);
    vi.mocked(prisma.ticket.count).mockResolvedValue(0 as never);
    vi.mocked(prisma.user.update).mockResolvedValue(mockGuestUser as never);
    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      if (typeof callback === 'function') {
        return callback(prisma);
      }
      return [];
    });

    const result = await removeGuest({
      email: 'guest@example.com',
      confirm: true,
    });

    expect(result.dryRun).toBe(false);
    expect(result.deleted).toBe(true);

    // Verify password rotation occurred before deletion
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'guest-uuid-1' },
        data: expect.objectContaining({
          passwordHash: expect.any(String),
        }),
      }),
    );

    // Verify deletion was executed
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it('TC-07: reports not found if guest account does not exist', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    const result = await removeGuest({
      email: 'nonexistent-guest@example.com',
      confirm: false,
    });

    expect(result.found).toBe(false);
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });
});
