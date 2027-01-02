import { Router } from 'express';
import * as contactController from '../../controllers/admin/contact.controller.js';
import validate from '../../middlewares/validate.middleware.js';
import { listContactMessagesSchema } from '../../validators/contact.validators.js';

/** Mounted at /admin/contact-messages. admin.routes.ts already applied login, requireAdmin and adminLimiter. */
const router = Router();

// EP-66
router.get('/', validate(listContactMessagesSchema), contactController.listContactMessages);

export default router;
