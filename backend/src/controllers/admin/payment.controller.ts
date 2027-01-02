import type { Response } from 'express';
import type { AuthRequest } from '../../types/index.js';
import asyncHandler from '../../utils/asyncHandler.js';
import { SuccessResponse } from '../../utils/ApiResponse.js';
import { HTTP_STATUS } from '../../constants/index.js';
import ApiError from '../../utils/ApiError.js';
import * as reviewService from '../../services/payment-review.service.js';
import {
  serializeAdminPayment,
  serializeAdminPaymentDetail,
} from '../../serializers/admin-payment.serializer.js';
import { serializePayment } from '../../serializers/payment.serializer.js';
import type { ListAdminPaymentsQuery } from '../../validators/payment.validators.js';

const requireAdminId = (req: AuthRequest): string => {
  if (!req.user) throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Not authenticated');
  return req.user.id;
};

/** EP-41: GET /admin/payments */
export const listPayments = asyncHandler(async (req: AuthRequest, res: Response) => {
  const page = await reviewService.listPaymentsForReview(
    req.validatedQuery as ListAdminPaymentsQuery,
  );
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Payments', {
      items: page.items.map(serializeAdminPayment),
      nextCursor: page.nextCursor,
    }),
  );
});

/** EP-42: GET /admin/payments/:paymentId */
export const getPayment = asyncHandler(async (req: AuthRequest, res: Response) => {
  const payment = await reviewService.getPaymentDetail(String(req.params.paymentId));
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Payment detail', {
      payment: serializeAdminPaymentDetail(payment),
    }),
  );
});

/** EP-43: POST /admin/payments/:paymentId/approve */
export const approvePayment = asyncHandler(async (req: AuthRequest, res: Response) => {
  const payment = await reviewService.approvePayment(
    requireAdminId(req),
    String(req.params.paymentId),
    req.body?.note,
  );
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Payment approved', { payment: serializePayment(payment) }),
  );
});

/** EP-44: POST /admin/payments/:paymentId/reject */
export const rejectPayment = asyncHandler(async (req: AuthRequest, res: Response) => {
  const payment = await reviewService.rejectPayment(
    requireAdminId(req),
    String(req.params.paymentId),
    req.body.reason,
  );
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Payment rejected', { payment: serializePayment(payment) }),
  );
});

/** EP-67: POST /admin/payments/:paymentId/reverify — ask Verify.ET again for a payment in review. */
export const reverifyPayment = asyncHandler(async (req: AuthRequest, res: Response) => {
  const result = await reviewService.reverifyPayment(
    requireAdminId(req),
    String(req.params.paymentId),
  );
  const message =
    result.state === 'verified'
      ? 'Re-check verified the payment'
      : `Re-check did not verify the payment (${result.outcome})`;
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, message, {
      state: result.state,
      outcome: result.state === 'verified' ? 'verified' : result.outcome,
      payment: serializePayment(result.payment),
    }),
  );
});
