import type { Response } from 'express';
import { HTTP_STATUS } from '../../constants/index.js';
import {
  serializeAdminUser,
  serializeAdminUserDetail,
} from '../../serializers/admin-user.serializer.js';
import * as usersService from '../../services/admin-users.service.js';
import type { AuthRequest } from '../../types/index.js';
import ApiError from '../../utils/ApiError.js';
import { SuccessResponse } from '../../utils/ApiResponse.js';
import asyncHandler from '../../utils/asyncHandler.js';
import type { ListUsersQuery } from '../../validators/admin.validators.js';

const requireAdminId = (req: AuthRequest): string => {
  if (!req.user) throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Not authenticated');
  return req.user.id;
};

/** EP-45: GET /admin/users */
export const listUsers = asyncHandler(async (req: AuthRequest, res: Response) => {
  const page = await usersService.listUsers(req.validatedQuery as ListUsersQuery);
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Users', {
      items: page.items.map(serializeAdminUser),
      nextCursor: page.nextCursor,
    }),
  );
});

/** EP-46: GET /admin/users/:userId */
export const getUser = asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = await usersService.getUserDetail(String(req.params.userId));
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'User detail', { user: serializeAdminUserDetail(user) }),
  );
});

/** EP-47: POST /admin/users/:userId/disable */
export const disableUser = asyncHandler(async (req: AuthRequest, res: Response) => {
  await usersService.disableUser(requireAdminId(req), String(req.params.userId), req.body.reason);
  res
    .status(HTTP_STATUS.OK)
    .json(new SuccessResponse(HTTP_STATUS.OK, 'User disabled', { disabled: true }));
});

/** EP-48: POST /admin/users/:userId/enable */
export const enableUser = asyncHandler(async (req: AuthRequest, res: Response) => {
  await usersService.enableUser(requireAdminId(req), String(req.params.userId), req.body?.reason);
  res
    .status(HTTP_STATUS.OK)
    .json(new SuccessResponse(HTTP_STATUS.OK, 'User enabled', { enabled: true }));
});
