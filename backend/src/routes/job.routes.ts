import { Router, type Request, type Response } from 'express';
import requireJobSecret from '../middlewares/job.middleware.js';
import asyncHandler from '../utils/asyncHandler.js';
import { SuccessResponse } from '../utils/ApiResponse.js';
import { HTTP_STATUS } from '../constants/index.js';

const router = Router();

// Internal jobs require x-job-secret header authentication
router.use(requireJobSecret);

// EP-56: POST /internal/jobs/renewal-reminders
router.post(
  '/renewal-reminders',
  asyncHandler(async (_req: Request, res: Response) => {
    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'Renewal reminders sent', {
        sent: 0,
        skipped: 0,
        failed: 0,
      }),
    );
  }),
);

// EP-58: POST /internal/jobs/cleanup
router.post(
  '/cleanup',
  asyncHandler(async (_req: Request, res: Response) => {
    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'Retention cleanup completed', {
        deleted: {
          paymentAttempts: 0,
          emailLogs: 0,
          aiUsageLogs: 0,
          tokens: 0,
        },
      }),
    );
  }),
);

export default router;
