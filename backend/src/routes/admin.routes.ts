import { Router, type Response } from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import requireAdmin from '../middlewares/admin.middleware.js';
import { adminLimiter } from '../middlewares/rateLimiter.middleware.js';
import adminPaymentRoutes from './admin/payment.routes.js';
import asyncHandler from '../utils/asyncHandler.js';
import { SuccessResponse } from '../utils/ApiResponse.js';
import { HTTP_STATUS } from '../constants/index.js';
import type { AuthRequest } from '../types/index.js';

const router = Router();

// All admin routes require authenticated session, admin role, and admin rate limiter
router.use(authMiddleware, requireAdmin, adminLimiter);

// EP-40: GET /admin/overview
router.get(
  '/overview',
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'Admin overview', {
        funnel: {
          registered: 0,
          verified: 0,
          githubConnected: 0,
          repoCreated: 0,
          firstTicket: 0,
          firstScore: 0,
          paid: 0,
          certified: 0,
        },
        dailySignups: [],
        passes: { active: 0, endingIn7Days: 0 },
        revenue: { currency: 'ETB', total: '0.00', byDay: [] },
      }),
    );
  }),
);

// EP-41 to EP-44
router.use('/payments', adminPaymentRoutes);

// EP-45: GET /admin/users
router.get(
  '/users',
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'Users list', {
        items: [],
      }),
    );
  }),
);

// EP-46: GET /admin/users/:userId
router.get(
  '/users/:userId',
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'User details', {
        user: null,
      }),
    );
  }),
);

// EP-47: POST /admin/users/:userId/disable
router.post(
  '/users/:userId/disable',
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'User disabled', {
        disabled: true,
      }),
    );
  }),
);

// EP-48: POST /admin/users/:userId/enable
router.post(
  '/users/:userId/enable',
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'User enabled', {
        enabled: true,
      }),
    );
  }),
);

// EP-49: POST /admin/certificates/:certificateId/revoke
router.post(
  '/certificates/:certificateId/revoke',
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'Certificate revoked', {
        revoked: true,
      }),
    );
  }),
);

// EP-50: GET /admin/audit-log
router.get(
  '/audit-log',
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'Audit logs', {
        items: [],
      }),
    );
  }),
);

// EP-57: GET /admin/feedback
router.get(
  '/feedback',
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'Feedback list', {
        items: [],
      }),
    );
  }),
);

export default router;
