import { Router, type Request, type Response } from 'express';
import { publicCertLimiter } from '../middlewares/rateLimiter.middleware.js';
import asyncHandler from '../utils/asyncHandler.js';
import { SuccessResponse } from '../utils/ApiResponse.js';
import { HTTP_STATUS } from '../constants/index.js';

const router = Router();

// EP-54: GET /public/certificates/:publicId
router.get(
  '/:publicId',
  publicCertLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');

    res.status(HTTP_STATUS.OK).json(
      new SuccessResponse(HTTP_STATUS.OK, 'Certificate retrieved', {
        publicId: req.params.publicId,
        status: 'valid',
        disclaimer:
          'WorkSim certificates record completed practice work, scored by an AI evaluator against a fixed rubric. They are not a professional qualification and are not verified by any employer.',
      }),
    );
  }),
);

export default router;
