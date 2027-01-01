import { Router } from 'express';
import * as payeeAccountController from '../../controllers/admin/payee-account.controller.js';
import validate from '../../middlewares/validate.middleware.js';
import {
  createPayeeAccountSchema,
  listPayeeAccountsSchema,
  updatePayeeAccountSchema,
} from '../../validators/payment.validators.js';

/**
 * Mounted at /admin/payee-accounts. admin.routes.ts already applied login, requireAdmin and the
 * admin rate limiter. These are the accounts users pay into: they used to live in environment
 * variables, so changing one meant a redeploy.
 */
const router = Router();

router.get('/', validate(listPayeeAccountsSchema), payeeAccountController.listAccounts);

router.post('/', validate(createPayeeAccountSchema), payeeAccountController.createAccount);

// Enabling and disabling is this same call with `enabled`.
router.patch('/:accountId', validate(updatePayeeAccountSchema), payeeAccountController.updateAccount);

export default router;
