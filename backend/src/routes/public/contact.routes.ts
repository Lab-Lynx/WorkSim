import { Router } from 'express';
import * as contactController from '../../controllers/contact.controller.js';
import { contactLimiter } from '../../middlewares/rateLimiter.middleware.js';
import validate from '../../middlewares/validate.middleware.js';
import { createContactSchema } from '../../validators/contact.validators.js';

const router = Router();

// EP-65: no login
router.post(
  '/',
  validate(createContactSchema),
  contactLimiter,
  contactController.createContactMessage,
);

export default router;
