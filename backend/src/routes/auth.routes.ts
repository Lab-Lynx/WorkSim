import { Router } from 'express';
import validate from '../middlewares/validate.middleware.js';
import authMiddleware from '../middlewares/auth.middleware.js';
import {
  authLimiter,
  registrationLimiter,
  resendVerificationLimiter,
} from '../middlewares/rateLimiter.middleware.js';
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  emailOnlySchema,
  resetPasswordSchema,
  changePasswordSchema,
} from '../schemas/auth.schema.js';
import * as authController from '../controllers/auth.controller.js';
import * as socialSignInController from '../controllers/social-sign-in.controller.js';

const router = Router();

// EP-01 – EP-05 (already built — extended in place, not redesigned)
router.post(
  '/register',
  registrationLimiter,
  authLimiter,
  validate(registerSchema),
  authController.register,
);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authMiddleware, authController.logout);
router.post('/logout-all', authMiddleware, authController.logoutAll);
router.get('/me', authMiddleware, authController.me);

// EP-06 – EP-10
router.post(
  '/verify-email',
  authLimiter,
  validate(verifyEmailSchema),
  authController.verifyEmail,
);
router.post(
  '/resend-verification',
  authLimiter,
  validate(emailOnlySchema),
  resendVerificationLimiter,
  authController.resendVerification,
);
router.post(
  '/forgot-password',
  authLimiter,
  validate(emailOnlySchema),
  authController.forgotPassword,
);
router.post(
  '/reset-password',
  authLimiter,
  validate(resetPasswordSchema),
  authController.resetPassword,
);
router.post(
  '/change-password',
  authMiddleware,
  validate(changePasswordSchema),
  authController.changePassword,
);

// EP-61 – EP-63: sign in with Google or GitHub. The browser opens the last two itself.
router.get('/providers', socialSignInController.listProviders);
router.get('/social/:provider', socialSignInController.start);
router.get('/social/:provider/callback', socialSignInController.callback);

export default router;
