import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/index.js';
import { runRetentionCleanup } from '../../services/cleanup.service.js';
import { sendRenewalReminders } from '../../services/subscription-renewal.service.js';
import { SuccessResponse } from '../../utils/ApiResponse.js';
import asyncHandler from '../../utils/asyncHandler.js';
import logger from '../../utils/logger.js';

/** Logs start and result. An error becomes a 500, so the scheduler sees that the run failed. */
const jobHandler = <T extends object>(name: string, message: string, run: () => Promise<T>) =>
  asyncHandler(async (req: Request, res: Response) => {
    const log = { job: name, requestId: req.id };
    logger.info(log, 'Job started');
    const summary = await run();
    logger.info({ ...log, summary }, 'Job finished');
    res.status(HTTP_STATUS.OK).json(new SuccessResponse(HTTP_STATUS.OK, message, summary));
  });

/** EP-56: POST /internal/jobs/renewal-reminders */
export const runRenewalReminders = jobHandler('renewal-reminders', 'Renewal reminders sent', () =>
  sendRenewalReminders(),
);

/** EP-58: POST /internal/jobs/cleanup */
export const runCleanup = jobHandler('cleanup', 'Retention cleanup completed', () =>
  runRetentionCleanup(),
);
