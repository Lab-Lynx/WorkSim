import type { NextFunction, Request, Response } from 'express';
import asyncHandler from '../../utils/asyncHandler.js';
import { SuccessResponse } from '../../utils/ApiResponse.js';
import { HTTP_STATUS } from '../../constants/index.js';
import * as certificateService from '../../services/certificate.service.js';
import { serializePublicCertificate } from '../../serializers/certificate.serializer.js';

/** Runs before everything else on the route, so 400, 404 and 429 answers have the headers too. */
export const setPrivacyHeaders = (_req: Request, res: Response, next: NextFunction): void => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  next();
};

/** EP-54: GET /public/certificates/:publicId */
export const getPublicCertificate = asyncHandler(async (req: Request, res: Response) => {
  const certificate = await certificateService.getPublicCertificate(String(req.params.publicId));
  res
    .status(HTTP_STATUS.OK)
    .json(
      new SuccessResponse(
        HTTP_STATUS.OK,
        'Certificate retrieved',
        serializePublicCertificate(certificate),
      ),
    );
});
