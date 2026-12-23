import { Router } from 'express';
import * as certificateController from '../../controllers/public/certificate.controller.js';
import { publicCertLimiter } from '../../middlewares/rateLimiter.middleware.js';
import validate from '../../middlewares/validate.middleware.js';
import { publicCertificateSchema } from '../../validators/certificate.validators.js';

const router = Router();

// EP-54: no login
router.get(
  '/:publicId',
  certificateController.setPrivacyHeaders,
  publicCertLimiter,
  validate(publicCertificateSchema),
  certificateController.getPublicCertificate,
);

export default router;
