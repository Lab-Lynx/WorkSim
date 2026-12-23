import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../constants/index.js';
import * as contactService from '../services/contact.service.js';
import { SuccessResponse } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

/** EP-65: POST /public/contact */
export const createContactMessage = asyncHandler(async (req: Request, res: Response) => {
  await contactService.createContactMessage(req.body);
  res
    .status(HTTP_STATUS.CREATED)
    .json(new SuccessResponse(HTTP_STATUS.CREATED, 'Message received', { received: true }));
});
