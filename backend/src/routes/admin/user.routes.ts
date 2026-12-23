import { Router } from 'express';
import * as userController from '../../controllers/admin/user.controller.js';
import validate from '../../middlewares/validate.middleware.js';
import {
  adminUserParamsSchema,
  disableUserSchema,
  enableUserSchema,
  listUsersSchema,
} from '../../validators/admin.validators.js';

/** Mounted at /admin/users. admin.routes.ts already applied login, requireAdmin and adminLimiter. */
const router = Router();

// EP-45
router.get('/', validate(listUsersSchema), userController.listUsers);

// EP-46
router.get('/:userId', validate(adminUserParamsSchema), userController.getUser);

// EP-47
router.post('/:userId/disable', validate(disableUserSchema), userController.disableUser);

// EP-48
router.post('/:userId/enable', validate(enableUserSchema), userController.enableUser);

export default router;
