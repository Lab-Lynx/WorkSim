import type { Response } from 'express';
import { HTTP_STATUS } from '../../constants/index.js';
import { serializePayeeAccount } from '../../serializers/payee-account.serializer.js';
import * as payeeAccounts from '../../services/payee-account.service.js';
import type { ManualProvider } from '../../services/payment-methods.js';
import type { AuthRequest } from '../../types/index.js';
import { SuccessResponse } from '../../utils/ApiResponse.js';
import asyncHandler from '../../utils/asyncHandler.js';
import type { ListPayeeAccountsQuery } from '../../validators/payment.validators.js';

/** GET /admin/payee-accounts. Disabled accounts are listed too, so they can be switched back on. */
export const listAccounts = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { provider } = (req.validatedQuery ?? {}) as ListPayeeAccountsQuery;
  const accounts = await payeeAccounts.listPayeeAccounts(provider as ManualProvider | undefined);
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Receiving accounts', {
      accounts: accounts.map(serializePayeeAccount),
    }),
  );
});

/** POST /admin/payee-accounts */
export const createAccount = asyncHandler(async (req: AuthRequest, res: Response) => {
  const account = await payeeAccounts.createPayeeAccount({
    ...req.body,
    provider: req.body.provider as ManualProvider,
  });
  res.status(HTTP_STATUS.CREATED).json(
    new SuccessResponse(HTTP_STATUS.CREATED, 'Receiving account created', {
      account: serializePayeeAccount(account),
    }),
  );
});

/** PATCH /admin/payee-accounts/:accountId. Sending `enabled` switches the account on or off. */
export const updateAccount = asyncHandler(async (req: AuthRequest, res: Response) => {
  const account = await payeeAccounts.updatePayeeAccount(String(req.params.accountId), req.body);
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Receiving account updated', {
      account: serializePayeeAccount(account),
    }),
  );
});
