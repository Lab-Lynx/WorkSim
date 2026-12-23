import { Router } from 'express';
import requireJobSecret from '../middlewares/job.middleware.js';
import * as jobsController from '../controllers/internal/jobs.controller.js';

/** Mounted at /internal. A scheduler calls these, so there is no user session, only the secret. */
const router = Router();

router.use(requireJobSecret);

// EP-56
router.post('/jobs/renewal-reminders', jobsController.runRenewalReminders);

// EP-58
router.post('/jobs/cleanup', jobsController.runCleanup);

export default router;
