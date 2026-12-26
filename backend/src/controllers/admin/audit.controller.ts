import type { Response } from 'express';
import { HTTP_STATUS } from '../../constants/index.js';
import * as auditReadService from '../../services/audit-read.service.js';
import type { AuthRequest } from '../../types/index.js';
import { SuccessResponse } from '../../utils/ApiResponse.js';
import asyncHandler from '../../utils/asyncHandler.js';
import type { ListAuditLogQuery } from '../../validators/admin.validators.js';

/** EP-50: GET /admin/audit-log */
export const listAuditLog = asyncHandler(async (req: AuthRequest, res: Response) => {
  const page = await auditReadService.listAuditLog(req.validatedQuery as ListAuditLogQuery);
  res.status(HTTP_STATUS.OK).json(new SuccessResponse(HTTP_STATUS.OK, 'Audit log', page));
});
