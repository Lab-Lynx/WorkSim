import { env } from '../config/env.js';
import { prisma } from '../config/db.js';
import logger from '../utils/logger.js';
import { sendPaymentResultEmail, type PaymentResultStatus } from './email.service.js';

/**
 * Tell the user about a payment result. Call it after the commit. It never throws, because a failed
 * email must not undo or hide a payment that worked (TC-54).
 */
export const notifyPaymentResult = async (
  userId: string,
  status: PaymentResultStatus,
  reason?: string,
): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user) return;
    await sendPaymentResultEmail({
      to: user.email,
      userId,
      status,
      reason,
      passDurationDays: env.PASS_DURATION_DAYS,
    });
  } catch (error) {
    logger.error({ err: error, userId, status }, 'Could not send the payment result email');
  }
};
