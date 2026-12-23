import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import logger from '../utils/logger.js';
import type { CreateContactInput } from '../validators/contact.validators.js';
import { getEmailCountsToday } from './email-log.service.js';
import { sendContactEmail } from './email.service.js';

/**
 * EP-65. The message is saved first. The email is only a notice, so a problem with it must not
 * tell the visitor that the message is lost.
 */
export const createContactMessage = async ({
  website,
  ...input
}: CreateContactInput): Promise<void> => {
  if (website) {
    logger.info('Contact message dropped: the hidden field was filled in');
    return;
  }
  const { id } = await prisma.contactMessage.create({ data: input });

  try {
    if (!env.SUPPORT_EMAIL) {
      logger.warn({ contactMessageId: id }, 'SUPPORT_EMAIL is not set, contact message only saved');
      return;
    }
    // Anybody can use the form. It must not use up the emails that new users need to verify.
    const { sent, softLimit } = await getEmailCountsToday();
    if (sent >= softLimit) {
      logger.warn({ contactMessageId: id }, 'Daily email limit reached, contact message only saved');
      return;
    }
    await sendContactEmail(env.SUPPORT_EMAIL, input);
    await prisma.contactMessage.update({ where: { id }, data: { emailedAt: new Date() } });
  } catch (err) {
    logger.error({ err, contactMessageId: id }, 'Contact message is saved but the email failed');
  }
};
