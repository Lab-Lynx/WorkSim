import type { Response } from 'express';
import { HTTP_STATUS } from '../../constants/index.js';
import * as certificateService from '../../services/certificate.service.js';
import type { AuthRequest } from '../../types/index.js';
import ApiError from '../../utils/ApiError.js';
import { SuccessResponse } from '../../utils/ApiResponse.js';
import asyncHandler from '../../utils/asyncHandler.js';

/** EP-49: POST /admin/certificates/:certificateId/revoke */
export const revokeCertificate = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Not authenticated');
  await certificateService.revokeCertificate(
    req.user.id,
    String(req.params.certificateId),
    req.body.reason,
  );
  res
    .status(HTTP_STATUS.OK)
    .json(new SuccessResponse(HTTP_STATUS.OK, 'Certificate revoked', { revoked: true }));
});
