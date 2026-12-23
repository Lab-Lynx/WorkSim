import { Router } from 'express';
import * as overviewController from '../../controllers/admin/overview.controller.js';
import validate from '../../middlewares/validate.middleware.js';
import { adminOverviewSchema } from '../../validators/admin-overview.validators.js';

/** Mounted at /admin/overview. admin.routes.ts already applied login, requireAdmin and adminLimiter. */
const router = Router();

// EP-40
router.get('/', validate(adminOverviewSchema), overviewController.getOverview);

export default router;
