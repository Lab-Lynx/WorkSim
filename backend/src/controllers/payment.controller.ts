import type { Response } from 'express';
import type { AuthRequest } from '../types/index.js';
import asyncHandler from '../utils/asyncHandler.js';
import { SuccessResponse } from '../utils/ApiResponse.js';
import { HTTP_STATUS } from '../constants/index.js';
import ApiError from '../utils/ApiError.js';
import * as subscriptionService from '../services/subscription.service.js';
import * as intentService from '../services/payment-intent.service.js';
import { verifyIntent } from '../services/payment-verify.service.js';
import { serializePayment } from '../serializers/payment.serializer.js';
import { serializePaymentIntent } from '../serializers/payment-intent.serializer.js';
import { serializeSubscription } from '../serializers/subscription.serializer.js';

const requireUser = (req: AuthRequest) => {
  if (!req.user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Not authenticated');
  }
  return req.user;
};

/** EP-17: GET /payments */
export const getPayments = asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = requireUser(req);
  const payments = await subscriptionService.listPayments(user.id);
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Payment history', {
      payments,
    }),
  );
});

/** EP-35: GET /payments/info */
export const getPaymentInfo = asyncHandler(async (req: AuthRequest, res: Response) => {
  const info = await intentService.getPaymentInfo(requireUser(req).id);
  res.status(HTTP_STATUS.OK).json(new SuccessResponse(HTTP_STATUS.OK, 'Payment options', info));
});

/** EP-36: POST /payments/intents. 201 for a new intent, 200 for the one that was already open. */
export const createPaymentIntent = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { intent, created } = await intentService.createIntent(
    requireUser(req).id,
    req.body.method,
    req.body.payeeAccountId,
  );
  const status = created ? HTTP_STATUS.CREATED : HTTP_STATUS.OK;
  res.status(status).json(
    new SuccessResponse(status, created ? 'Payment intent created' : 'Payment intent already open', {
      intent: serializePaymentIntent(intent),
    }),
  );
});

/** EP-37: POST /payments/intents/:intentId/verify */
export const verifyPaymentIntent = asyncHandler(async (req: AuthRequest, res: Response) => {
  const result = await verifyIntent(
    requireUser(req).id,
    String(req.params.intentId),
    req.body.reference,
  );
  const payment = serializePayment(result.payment);

  if (result.state === 'under_review') {
    res.status(HTTP_STATUS.ACCEPTED).json(
      new SuccessResponse(
        HTTP_STATUS.ACCEPTED,
        'We could not check your payment right now. We will review it. Please do not pay again',
        { payment },
      ),
    );
    return;
  }
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Payment confirmed', {
      payment,
      subscription: serializeSubscription(result.subscription),
    }),
  );
});

/** EP-38: GET /payments/intents/current */
export const getCurrentIntent = asyncHandler(async (req: AuthRequest, res: Response) => {
  const intent = await intentService.getCurrentIntent(requireUser(req).id);
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Current payment intent', {
      intent: intent ? serializePaymentIntent(intent) : null,
    }),
  );
});
