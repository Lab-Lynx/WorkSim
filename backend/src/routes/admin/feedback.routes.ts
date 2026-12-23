import { Router } from 'express';
import * as feedbackController from '../../controllers/admin/feedback.controller.js';
import validate from '../../middlewares/validate.middleware.js';
import { listFeedbackSchema } from '../../validators/feedback.validators.js';

/** Mounted at /admin/feedback. admin.routes.ts already applied login, requireAdmin and adminLimiter. */
const router = Router();

// EP-57
router.get('/', validate(listFeedbackSchema), feedbackController.listFeedback);

export default router;
