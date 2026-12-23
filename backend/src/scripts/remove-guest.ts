import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { prisma } from '../config/db.js';
import logger from '../utils/logger.js';

export interface RemoveGuestOptions {
  email?: string;
  confirm?: boolean;
  client?: typeof prisma;
}

export interface RemoveGuestResult {
  found: boolean;
  dryRun: boolean;
  deleted?: boolean;
  user?: {
    id: string;
    email: string;
    name: string | null;
  };
  counts: {
    refreshTokens: number;
    payments: number;
    tickets: number;
  };
}

/**
 * Doc 14 §14.5, Doc 17 TC-05–TC-07, FR-55, A-94, D-P07:
 * Removes the demo guest account and associated data.
 * Dry-run by default: lists what would be deleted and modifies nothing unless confirm is true.
 * When confirm is true, rotates the guest password before deleting to invalidate credentials,
 * and deletes related records inside a transaction.
 */
export async function removeGuest(
  options: RemoveGuestOptions = {},
): Promise<RemoveGuestResult> {
  const db = options.client ?? prisma;
  const targetEmail = (
    options.email ||
    process.env.GUEST_LOGIN_EMAIL ||
    process.env.GUEST_EMAIL ||
    'guest@example.com'
  ).toLowerCase().trim();

  const isConfirmed = Boolean(options.confirm);

  const user = await db.user.findUnique({
    where: { email: targetEmail },
  });

  if (!user) {
    logger.info(`Guest account with email "${targetEmail}" was not found.`);
    return {
      found: false,
      dryRun: !isConfirmed,
      counts: {
        refreshTokens: 0,
        payments: 0,
        tickets: 0,
      },
    };
  }

  const [refreshTokens, payments, tickets] = await Promise.all([
    db.refreshToken.count({ where: { userId: user.id } }),
    db.payment.count({ where: { userId: user.id } }),
    db.ticket.count({ where: { userId: user.id } }),
  ]);

  const counts = {
    refreshTokens,
    payments,
    tickets,
  };

  if (!isConfirmed) {
    logger.info(
      `[DRY RUN] Would delete guest user "${user.email}" (${user.id}) and related data: ${JSON.stringify(counts)}. Run with --confirm to delete.`,
    );
    return {
      found: true,
      dryRun: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      counts,
    };
  }

  // Pre-deletion step: Rotate guest password before deleting (checklist requirement)
  const randomPassword = crypto.randomBytes(32).toString('hex');
  const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS ?? '10') || 10;
  const rotatedPasswordHash = await bcrypt.hash(randomPassword, saltRounds);

  await db.user.update({
    where: { id: user.id },
    data: {
      passwordHash: rotatedPasswordHash,
    },
  });

  // Delete related rows and the user atomically
  await db.$transaction(async (tx) => {
    await tx.refreshToken.deleteMany({ where: { userId: user.id } });
    await tx.payment.deleteMany({ where: { userId: user.id } });
    await tx.ticket.deleteMany({ where: { userId: user.id } });
    await tx.user.delete({ where: { id: user.id } });
  });

  logger.info(
    `Successfully deleted guest user "${user.email}" (${user.id}) and related records.`,
  );

  return {
    found: true,
    dryRun: false,
    deleted: true,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    counts,
  };
}

if (process.argv[1]?.includes('remove-guest')) {
  const confirm =
    process.argv.includes('--confirm') ||
    process.argv.includes('--delete') ||
    process.argv.includes('--force');

  const emailArg = process.argv
    .find((arg) => arg.startsWith('--email='))
    ?.split('=')[1];

  removeGuest({ confirm, email: emailArg })
    .then((res) => {
      if (res.dryRun) {
        logger.info('Dry run finished. Pass --confirm to execute deletion.');
      } else {
        logger.info('Deletion completed.');
      }
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err }, 'Failed to remove guest user');
      process.exit(1);
    });
}

export default removeGuest;
