import { Router } from 'express';
import * as certificateController from '../../controllers/admin/certificate.controller.js';
import validate from '../../middlewares/validate.middleware.js';
import { revokeCertificateSchema } from '../../validators/certificate.validators.js';

/** Mounted at /admin/certificates. admin.routes.ts already applied login, requireAdmin and adminLimiter. */
const router = Router();

// EP-49
router.post(
  '/:certificateId/revoke',
  validate(revokeCertificateSchema),
  certificateController.revokeCertificate,
);

export default router;
