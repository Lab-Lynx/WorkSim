import type { PayeeAccount } from '@prisma/client';
import { METHOD_BY_PROVIDER, type ManualProvider } from '../services/payment-methods.js';

/** One receiving account as an admin sees it, with the method name the billing page uses. */
export const serializePayeeAccount = (account: PayeeAccount) => ({
  id: account.id,
  provider: account.provider,
  method: METHOD_BY_PROVIDER[account.provider as ManualProvider] ?? null,
  kind: account.kind,
  value: account.value,
  holderName: account.holderName,
  label: account.label,
  enabled: account.enabled,
  createdAt: account.createdAt,
  updatedAt: account.updatedAt,
});
