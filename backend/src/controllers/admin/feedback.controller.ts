import type { Response } from 'express';
import { HTTP_STATUS } from '../../constants/index.js';
import * as feedbackService from '../../services/feedback.service.js';
import type { AuthRequest } from '../../types/index.js';
import { SuccessResponse } from '../../utils/ApiResponse.js';
import asyncHandler from '../../utils/asyncHandler.js';
import type { ListFeedbackQuery } from '../../validators/feedback.validators.js';

/** EP-57: GET /admin/feedback */
export const listFeedback = asyncHandler(async (req: AuthRequest, res: Response) => {
  const page = await feedbackService.listFeedback(req.validatedQuery as ListFeedbackQuery);
  res.status(HTTP_STATUS.OK).json(new SuccessResponse(HTTP_STATUS.OK, 'Feedback', page));
});
