import { Router, type Response } from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import requireVerifiedEmail from '../middlewares/verified.middleware.js';
import asyncHandler from '../utils/asyncHandler.js';
import { SuccessResponse } from '../utils/ApiResponse.js';
import { HTTP_STATUS } from '../constants/index.js';
import type { AuthRequest } from '../types/index.js';

const router = Router();

// EP-51: GET /certificates/eligibility
router.get(
  '/eligibility',
  authMiddleware,
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'Certificate eligibility', {
        eligible: false,
        tasksDone: 0,
        tasksRequired: 5,
        average: '0.00',
        averageRequired: '60.00',
        missing: [],
        certificate: null,
      }),
    );
  }),
);

// EP-52: POST /certificates (requires verified email)
router.post(
  '/',
  authMiddleware,
  requireVerifiedEmail,
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.status(HTTP_STATUS.CREATED).json(
      new SuccessResponse(HTTP_STATUS.CREATED, 'Certificate claimed', {
        certificate: null,
      }),
    );
  }),
);

// EP-53: GET /certificates/me
router.get(
  '/me',
  authMiddleware,
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'User certificate', {
        certificate: null,
      }),
    );
  }),
);

export default router;
