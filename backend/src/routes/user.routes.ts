import { Router } from 'express';
import validate from '../middlewares/validate.middleware.js';
import authMiddleware from '../middlewares/auth.middleware.js';
import { acceptTermsSchema, updateDisplayNameSchema } from '../validators/user.validators.js';
import * as userController from '../controllers/user.controller.js';

const router = Router();

router.get('/me', authMiddleware, userController.getMe);
router.patch('/me', authMiddleware, validate(updateDisplayNameSchema), userController.updateMe);
// EP-59 — no verified-email gate: terms must be acceptable before the email is verified
router.post(
  '/me/accept-terms',
  authMiddleware,
  validate(acceptTermsSchema),
  userController.acceptTerms,
);

export default router;
