import { Router } from 'express';
import * as feedbackController from '../controllers/feedback.controller.js';
import authMiddleware from '../middlewares/auth.middleware.js';
import { feedbackLimiter } from '../middlewares/rateLimiter.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import { createFeedbackSchema } from '../validators/feedback.validators.js';

const router = Router();

// EP-55
router.post(
  '/',
  authMiddleware,
  feedbackLimiter,
  validate(createFeedbackSchema),
  feedbackController.createFeedback,
);

export default router;
