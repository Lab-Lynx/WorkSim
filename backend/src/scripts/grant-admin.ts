import { prisma } from '../config/db.js';
import { writeAuditLog, AUDIT_ACTIONS } from '../services/audit.service.js';
import logger from '../utils/logger.js';
import ApiError from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/index.js';

export interface GrantAdminOptions {
  email: string;
  actorId?: string | null;
  note?: string | null;
  client?: typeof prisma;
}

export interface GrantAdminResult {
  success: boolean;
  user: {
    id: string;
    email: string;
    role: string;
  };
}

/**
 * Doc 14 §14.6, A-87, D-P12, FR-75:
 * The only way to grant the admin role.
 * There is no screen to grant admin. This script must be run by a maintainer only.
 * Refuses unknown users.
 * Every grant records an audit row `admin.grant` via `writeAuditLog`.
 */
export async function grantAdmin(
  options: GrantAdminOptions,
): Promise<GrantAdminResult> {
  const { email, actorId, note, client } = options;

  if (!email || typeof email !== 'string' || email.trim() === '') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Email is required to grant admin role');
  }

  const normalizedEmail = email.toLowerCase().trim();
  const db = client ?? prisma;

  const user = await db.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      `User with email "${normalizedEmail}" was not found`,
    );
  }

  // Update role and create audit log entry
  const updatedUser = await db.user.update({
    where: { id: user.id },
    data: { role: 'admin' },
  });

  await writeAuditLog(
    {
      actorId: actorId ?? null,
      action: AUDIT_ACTIONS.ADMIN_GRANT,
      targetType: 'user',
      targetId: user.id,
      note: note ?? `Granted admin role to ${user.email} via maintainer script`,
      metadata: {
        email: user.email,
        previousRole: user.role,
      },
    },
    db as never,
  );

  logger.info(`Granted role "admin" to user "${user.email}" (${user.id}).`);

  return {
    success: true,
    user: {
      id: updatedUser.id,
      email: updatedUser.email,
      role: updatedUser.role,
    },
  };
}

if (process.argv[1]?.includes('grant-admin')) {
  const emailArg =
    process.argv.find((arg) => arg.startsWith('--email='))?.split('=')[1] ??
    process.argv[2];

  if (!emailArg) {
    logger.error('Usage: npm run grant-admin -- --email=<user-email>');
    process.exit(1);
  }

  grantAdmin({ email: emailArg })
    .then((result) => {
      logger.info(
        `Successfully granted admin privileges to ${result.user.email} (${result.user.id}).`,
      );
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err }, 'Failed to grant admin role');
      process.exit(1);
    });
}

export default grantAdmin;
