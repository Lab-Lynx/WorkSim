import { Router } from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import requireVerifiedEmail from '../middlewares/verified.middleware.js';
import {
  intentCreateLimiter,
  paymentVerifyLimiter,
} from '../middlewares/rateLimiter.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import { createIntentSchema, verifyIntentSchema } from '../validators/payment.validators.js';
import * as paymentController from '../controllers/payment.controller.js';

const router = Router();

// EP-17: payment history
router.get('/', authMiddleware, paymentController.getPayments);

// EP-35: payment configuration / options info
router.get('/info', authMiddleware, paymentController.getPaymentInfo);

// EP-36: create payment intent (requires verified email & rate limited)
router.post(
  '/intents',
  authMiddleware,
  intentCreateLimiter,
  requireVerifiedEmail,
  validate(createIntentSchema),
  paymentController.createPaymentIntent,
);

// EP-37: verify manual payment intent (requires verified email & rate limited)
router.post(
  '/intents/:intentId/verify',
  authMiddleware,
  paymentVerifyLimiter,
  requireVerifiedEmail,
  validate(verifyIntentSchema),
  paymentController.verifyPaymentIntent,
);

// EP-38: current open payment intent
router.get('/intents/current', authMiddleware, paymentController.getCurrentIntent);

export default router;
