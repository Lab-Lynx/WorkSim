import { Router, type Response } from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import { feedbackLimiter } from '../middlewares/rateLimiter.middleware.js';
import asyncHandler from '../utils/asyncHandler.js';
import { SuccessResponse } from '../utils/ApiResponse.js';
import { HTTP_STATUS } from '../constants/index.js';
import type { AuthRequest } from '../types/index.js';

const router = Router();

// EP-55: POST /feedback
router.post(
  '/',
  authMiddleware,
  feedbackLimiter,
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.status(HTTP_STATUS.CREATED).json(
      new SuccessResponse(HTTP_STATUS.CREATED, 'Feedback received', {
        received: true,
      }),
    );
  }),
);

export default router;
