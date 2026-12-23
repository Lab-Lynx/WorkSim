import type { Response } from 'express';
import { HTTP_STATUS } from '../../constants/index.js';
import * as overviewService from '../../services/admin-overview.service.js';
import type { AuthRequest } from '../../types/index.js';
import { SuccessResponse } from '../../utils/ApiResponse.js';
import asyncHandler from '../../utils/asyncHandler.js';
import type { AdminOverviewQuery } from '../../validators/admin-overview.validators.js';

/** EP-40: GET /admin/overview */
export const getOverview = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { from, to } = req.validatedQuery as AdminOverviewQuery;
  const overview = await overviewService.getAdminOverview({ from, to });
  res
    .status(HTTP_STATUS.OK)
    .json(new SuccessResponse(HTTP_STATUS.OK, 'Overview retrieved successfully', overview));
});
