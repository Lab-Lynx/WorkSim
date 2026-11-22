import type { Response } from 'express';
import { AuthRequest } from '../types/index.js';
import asyncHandler from '../utils/asyncHandler.js';
import { SuccessResponse } from '../utils/ApiResponse.js';
import { HTTP_STATUS } from '../constants/index.js';
import ApiError from '../utils/ApiError.js';
import * as subscriptionService from '../services/subscription.service.js';
import { prisma } from '../config/db.js';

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
  requireUser(req);
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Payment options', {
      price: '450.00',
      currency: 'ETB',
      durationDays: 30,
      freeTicketsTotal: 5,
      freeTicketsUsed: 0,
      methods: [],
      supportEmail: 'support@worksim.et',
      activePassEndsAt: null,
    }),
  );
});

/** EP-36: POST /payments/intents */
export const createPaymentIntent = asyncHandler(async (req: AuthRequest, res: Response) => {
  requireUser(req);
  res.status(HTTP_STATUS.CREATED).json(
    new SuccessResponse(HTTP_STATUS.CREATED, 'Payment intent created', {
      intent: null,
    }),
  );
});

/** EP-37: POST /payments/intents/:intentId/verify */
export const verifyPaymentIntent = asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = requireUser(req);
  const rawIntentId = req.params.intentId;
  const intentId = Array.isArray(rawIntentId) ? rawIntentId[0] : rawIntentId;

  if (intentId) {
    const payment = await prisma.payment.findUnique({
      where: { id: intentId },
    });
    if (!payment || payment.userId !== user.id) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Payment intent not found');
    }
  }

  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Payment verification initiated', {
      status: 'pending',
    }),
  );
});

/** EP-38: GET /payments/intents/current */
export const getCurrentIntent = asyncHandler(async (req: AuthRequest, res: Response) => {
  requireUser(req);
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Current payment intent', {
      intent: null,
    }),
  );
});
