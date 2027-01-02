import { Router } from 'express';
import * as adminPaymentController from '../../controllers/admin/payment.controller.js';
import validate from '../../middlewares/validate.middleware.js';
import {
  adminPaymentParamsSchema,
  approvePaymentSchema,
  listAdminPaymentsSchema,
  rejectPaymentSchema,
} from '../../validators/payment.validators.js';

/** Mounted at /admin/payments. admin.routes.ts already applied login, requireAdmin and adminLimiter. */
const router = Router();

// EP-41
router.get('/', validate(listAdminPaymentsSchema), adminPaymentController.listPayments);

// EP-42
router.get('/:paymentId', validate(adminPaymentParamsSchema), adminPaymentController.getPayment);

// EP-43
router.post(
  '/:paymentId/approve',
  validate(approvePaymentSchema),
  adminPaymentController.approvePayment,
);

// EP-44
router.post(
  '/:paymentId/reject',
  validate(rejectPaymentSchema),
  adminPaymentController.rejectPayment,
);

// EP-67
router.post(
  '/:paymentId/reverify',
  validate(adminPaymentParamsSchema),
  adminPaymentController.reverifyPayment,
);

export default router;
