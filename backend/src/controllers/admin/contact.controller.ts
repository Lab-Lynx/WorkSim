import type { Response } from 'express';
import { HTTP_STATUS } from '../../constants/index.js';
import * as contactService from '../../services/contact.service.js';
import type { AuthRequest } from '../../types/index.js';
import { SuccessResponse } from '../../utils/ApiResponse.js';
import asyncHandler from '../../utils/asyncHandler.js';
import type { ListContactMessagesQuery } from '../../validators/contact.validators.js';

/** EP-66: GET /admin/contact-messages */
export const listContactMessages = asyncHandler(async (req: AuthRequest, res: Response) => {
  const page = await contactService.listContactMessages(
    req.validatedQuery as ListContactMessagesQuery,
  );
  res.status(HTTP_STATUS.OK).json(new SuccessResponse(HTTP_STATUS.OK, 'Contact messages', page));
});
