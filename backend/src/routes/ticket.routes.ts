import { Router } from 'express';
import validate from '../middlewares/validate.middleware.js';
import authMiddleware from '../middlewares/auth.middleware.js';
import requireVerifiedEmail from '../middlewares/verified.middleware.js';
import {
  requireGitHubConnection,
  requireStarterRepo,
} from '../middlewares/access.middleware.js';
import {
  abandonTicketParamsSchema,
  assignTicketSchema,
  getTicketParamsSchema,
  startTicketParamsSchema,
} from '../validators/ticket.validators.js';
import * as ticketController from '../controllers/ticket.controller.js';
import { ticketAssignmentLimiter } from '../middlewares/rateLimiter.middleware.js';

const router = Router();

/** EP-23 — assign next ticket (requires verified email, FR-57) */
router.post(
  '/',
  authMiddleware,
  requireVerifiedEmail,
  requireGitHubConnection,
  requireStarterRepo,
  validate(assignTicketSchema),
  ticketAssignmentLimiter,
  ticketController.assignTicket,
);

/** EP-24 — current active ticket */
router.get('/current', authMiddleware, ticketController.currentTicket);

/** EP-25 — get ticket by id */
router.get(
  '/:ticketId',
  authMiddleware,
  validate(getTicketParamsSchema),
  ticketController.getTicket,
);

/** EP-26 — start ticket */
router.post(
  '/:ticketId/start',
  authMiddleware,
  validate(startTicketParamsSchema),
  ticketController.startTicket,
);

/** EP-27 — abandon ticket */
router.post(
  '/:ticketId/abandon',
  authMiddleware,
  requireGitHubConnection,
  requireStarterRepo,
  validate(abandonTicketParamsSchema),
  ticketController.abandonTicket,
);

export default router;
