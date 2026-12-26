import type { Response } from 'express';
import { HTTP_STATUS } from '../constants/index.js';
import * as feedbackService from '../services/feedback.service.js';
import type { AuthRequest } from '../types/index.js';
import ApiError from '../utils/ApiError.js';
import { SuccessResponse } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

/** EP-55: POST /feedback */
export const createFeedback = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Not authenticated');
  await feedbackService.createFeedback(req.user.id, req.body);
  res
    .status(HTTP_STATUS.CREATED)
    .json(new SuccessResponse(HTTP_STATUS.CREATED, 'Feedback received', { received: true }));
});
