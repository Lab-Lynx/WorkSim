import type { Response } from 'express';
import type { AuthRequest } from '../types/index.js';
import asyncHandler from '../utils/asyncHandler.js';
import { SuccessResponse } from '../utils/ApiResponse.js';
import { HTTP_STATUS } from '../constants/index.js';
import ApiError from '../utils/ApiError.js';
import * as certificateService from '../services/certificate.service.js';
import {
  serializeCertificateProgress,
  serializeClaimedCertificate,
  serializeMyCertificate,
} from '../serializers/certificate.serializer.js';

const requireUserId = (req: AuthRequest): string => {
  if (!req.user) throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Not authenticated');
  return req.user.id;
};

/** EP-51: GET /certificates/eligibility */
export const getEligibility = asyncHandler(async (req: AuthRequest, res: Response) => {
  const progress = await certificateService.getCertificateProgress(requireUserId(req));
  res
    .status(HTTP_STATUS.OK)
    .json(
      new SuccessResponse(
        HTTP_STATUS.OK,
        'Certificate eligibility',
        serializeCertificateProgress(progress),
      ),
    );
});

/** EP-52: POST /certificates */
export const claimCertificate = asyncHandler(async (req: AuthRequest, res: Response) => {
  const certificate = await certificateService.claimCertificate(
    requireUserId(req),
    req.body.displayName,
  );
  res.status(HTTP_STATUS.CREATED).json(
    new SuccessResponse(HTTP_STATUS.CREATED, 'Certificate claimed', {
      certificate: serializeClaimedCertificate(certificate),
    }),
  );
});

/** EP-53: GET /certificates/me */
export const getMyCertificate = asyncHandler(async (req: AuthRequest, res: Response) => {
  const certificate = await certificateService.getMyCertificate(requireUserId(req));
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'User certificate', {
      certificate: certificate && serializeMyCertificate(certificate),
    }),
  );
});
