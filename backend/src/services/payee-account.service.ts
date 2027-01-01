import { Prisma, type PayeeAccount, type PayeeAccountKind } from '@prisma/client';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { HTTP_STATUS } from '../constants/index.js';
import type { ExpectedReceiver, ManualMethod } from '../integrations/payments/manual-verifier.js';
import ApiError, { API_ERROR_CODES } from '../utils/ApiError.js';
import {
  MANUAL_METHODS,
  MANUAL_PROVIDERS,
  METHOD_BY_PROVIDER,
  PROVIDER_BY_METHOD,
  receiverKindOf,
  type ManualProvider,
  type Payee,
} from './payment-methods.js';

/**
 * Where a payment must be sent. Normally a `PayeeAccount` row an admin created. `id` is null for
 * the one case that has no row: a deploy that still carries its CBE or Telebirr account in the
 * environment and has not moved it into the database yet.
 */
export interface PayeeAccountView {
  id: string | null;
  provider: ManualProvider;
  kind: PayeeAccountKind;
  value: string;
  holderName: string;
  label: string | null;
}

/** A stored row as the rest of the code sees it. */
export const toAccountView = (row: PayeeAccount): PayeeAccountView => ({
  id: row.id,
  provider: row.provider as ManualProvider,
  kind: row.kind,
  value: row.value,
  holderName: row.holderName,
  label: row.label,
});

/**
 * The account an old deploy keeps in the environment. Used only while a method has no row of its
 * own, so a running deploy keeps taking payments after this release without an admin touching
 * anything. Only the two methods that ever had environment variables can have one.
 */
export const envAccount = (method: ManualMethod): PayeeAccountView | null => {
  const [value, holderName] =
    method === 'cbe'
      ? [env.PAYMENT_CBE_ACCOUNT_NUMBER, env.PAYMENT_CBE_ACCOUNT_NAME]
      : method === 'telebirr'
        ? [env.PAYMENT_TELEBIRR_NUMBER, env.PAYMENT_TELEBIRR_NAME]
        : [undefined, undefined];
  if (!value || !holderName) return null;
  return {
    id: null,
    provider: PROVIDER_BY_METHOD[method],
    kind: receiverKindOf(method),
    value,
    holderName,
    label: null,
  };
};

const withEnvFallback = (method: ManualMethod, rows: PayeeAccount[]): PayeeAccountView[] => {
  if (rows.length > 0) return rows.map(toAccountView);
  const fallback = envAccount(method);
  return fallback ? [fallback] : [];
};

const OLDEST_FIRST = [{ createdAt: 'asc' }, { id: 'asc' }] as const;

/** The enabled accounts a user can pay into for one method, database first, environment after. */
export const listEnabledAccounts = async (method: ManualMethod): Promise<PayeeAccountView[]> =>
  withEnvFallback(
    method,
    await prisma.payeeAccount.findMany({
      where: { provider: PROVIDER_BY_METHOD[method], enabled: true },
      orderBy: [...OLDEST_FIRST],
    }),
  );

/** The same for every method, in one query. Every method is in the map, possibly with no account. */
export const listEnabledAccountsByMethod = async (): Promise<
  Map<ManualMethod, PayeeAccountView[]>
> => {
  const rows = await prisma.payeeAccount.findMany({
    where: { enabled: true, provider: { in: MANUAL_PROVIDERS } },
    orderBy: [...OLDEST_FIRST],
  });
  const grouped = new Map<ManualMethod, PayeeAccount[]>();
  for (const row of rows) {
    const method = METHOD_BY_PROVIDER[row.provider as ManualProvider];
    if (method) grouped.set(method, [...(grouped.get(method) ?? []), row]);
  }
  return new Map(
    MANUAL_METHODS.map((method) => [method, withEnvFallback(method, grouped.get(method) ?? [])]),
  );
};

/**
 * The account this payment must be sent to. With no `payeeAccountId` the user takes the first
 * enabled account; with one, that account, as long as it belongs to this method and is enabled.
 */
export const resolveAccountForIntent = async (
  method: ManualMethod,
  payeeAccountId?: string,
): Promise<PayeeAccountView | null> => {
  const accounts = await listEnabledAccounts(method);
  if (!payeeAccountId) return accounts[0] ?? null;
  const picked = accounts.find((account) => account.id === payeeAccountId);
  if (!picked) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'This receiving account is not available',
      API_ERROR_CODES.PROVIDER_DISABLED,
    );
  }
  return picked;
};

/** The same account in the shape the verifier compares with. */
export const toExpectedReceiver = (account: PayeeAccountView | null): ExpectedReceiver | null =>
  account === null
    ? null
    : { kind: account.kind, value: account.value, name: account.holderName };

/** The public "send the money here" shape the billing page has always shown. */
export const toPayee = (account: PayeeAccountView | null): Payee | null =>
  account === null ? null : { name: account.holderName, account: account.value };

// --- Admin (EP-P1 to EP-P3) ---

export interface CreatePayeeAccountInput {
  provider: ManualProvider;
  value: string;
  holderName: string;
  label?: string;
  enabled?: boolean;
}

export type UpdatePayeeAccountInput = Partial<
  Pick<PayeeAccount, 'value' | 'holderName' | 'enabled'>
> & { label?: string | null };

const takenValue = () =>
  new ApiError(
    HTTP_STATUS.CONFLICT,
    'This bank already has an account with that number',
    API_ERROR_CODES.ALREADY_EXISTS,
  );

const isValueTaken = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/** Every account an admin set up, disabled ones included, newest bank first. */
export const listPayeeAccounts = (provider?: ManualProvider): Promise<PayeeAccount[]> =>
  prisma.payeeAccount.findMany({
    where: provider ? { provider } : {},
    orderBy: [{ provider: 'asc' }, { createdAt: 'asc' }],
  });

/**
 * `kind` is never sent by the caller: which of the nine banks it is already decides whether the
 * account is a number or a phone, so the two can never drift apart.
 */
export const createPayeeAccount = async (
  input: CreatePayeeAccountInput,
): Promise<PayeeAccount> => {
  const method = METHOD_BY_PROVIDER[input.provider];
  if (!method) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'This payment method cannot receive transfers');
  }
  try {
    return await prisma.payeeAccount.create({
      data: {
        provider: input.provider,
        kind: receiverKindOf(method),
        value: input.value,
        holderName: input.holderName,
        label: input.label ?? null,
        enabled: input.enabled ?? true,
      },
    });
  } catch (error) {
    if (isValueTaken(error)) throw takenValue();
    throw error;
  }
};

/** Changes the fields an admin may change. Enabling and disabling is `enabled` on this call. */
export const updatePayeeAccount = async (
  id: string,
  input: UpdatePayeeAccountInput,
): Promise<PayeeAccount> => {
  try {
    return await prisma.payeeAccount.update({ where: { id }, data: input });
  } catch (error) {
    if (isValueTaken(error)) throw takenValue();
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Receiving account not found');
    }
    throw error;
  }
};
