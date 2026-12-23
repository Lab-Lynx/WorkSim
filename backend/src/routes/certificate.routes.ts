import { Router } from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import requireVerifiedEmail from '../middlewares/verified.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import { claimCertificateSchema } from '../validators/certificate.validators.js';
import * as certificateController from '../controllers/certificate.controller.js';

const router = Router();

// EP-51
router.get('/eligibility', authMiddleware, certificateController.getEligibility);

// EP-52: requires verified email
router.post(
  '/',
  authMiddleware,
  requireVerifiedEmail,
  validate(claimCertificateSchema),
  certificateController.claimCertificate,
);

// EP-53
router.get('/me', authMiddleware, certificateController.getMyCertificate);

export default router;
