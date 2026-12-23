import { Router } from 'express';
import * as auditController from '../../controllers/admin/audit.controller.js';
import validate from '../../middlewares/validate.middleware.js';
import { listAuditLogSchema } from '../../validators/admin.validators.js';

/** Mounted at /admin/audit-log. admin.routes.ts already applied login, requireAdmin and adminLimiter. */
const router = Router();

// EP-50
router.get('/', validate(listAuditLogSchema), auditController.listAuditLog);

export default router;
