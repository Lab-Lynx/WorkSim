import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import { getErrorCodeInfo } from '@/lib/api/error-codes';
import { shouldRetryQuery, type ApiError } from '@/lib/api/errors';
import { friendlyMessage } from '@/lib/api/friendly-error';
import { queryKeys } from '@/lib/query-keys';
import type { AdminPayeeAccount, ManualPaymentProvider } from '@/types';

const PATH = '/admin/payee-accounts';

/** EP-P1. Disabled accounts come too, so an admin can switch one back on. */
export function usePayeeAccounts(): UseQueryResult<AdminPayeeAccount[], ApiError> {
  return useQuery<AdminPayeeAccount[], ApiError>({
    queryKey: queryKeys.admin.payeeAccounts,
    queryFn: async () =>
      (await apiRequest<{ accounts: AdminPayeeAccount[] }>('GET', PATH)).data.accounts,
    retry: shouldRetryQuery,
  });
}

/** EP-P2. `kind` is missing on purpose: the server reads it from the bank. */
export interface CreatePayeeAccountInput {
  provider: ManualPaymentProvider;
  value: string;
  holderName: string;
  label?: string;
  enabled: boolean;
}

/** EP-P3. Only what an admin may change. A null label clears the one that is there. */
export interface UpdatePayeeAccountInput {
  value?: string;
  holderName?: string;
  label?: string | null;
  enabled?: boolean;
}

function useSaveAccount<TInput>(
  send: (input: TInput) => Promise<AdminPayeeAccount>
): UseMutationResult<AdminPayeeAccount, ApiError, TInput> {
  const queryClient = useQueryClient();
  return useMutation<AdminPayeeAccount, ApiError, TInput>({
    mutationFn: send,
    retry: false,
    // The list is loaded again before the form clears, so the admin sees what was saved.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.payeeAccounts }),
  });
}

export const useCreatePayeeAccount = (): UseMutationResult<
  AdminPayeeAccount,
  ApiError,
  CreatePayeeAccountInput
> =>
  useSaveAccount<CreatePayeeAccountInput>(
    async (input) =>
      (await apiRequest<{ account: AdminPayeeAccount }>('POST', PATH, { body: input })).data.account
  );

export const useUpdatePayeeAccount = (
  accountId: string
): UseMutationResult<AdminPayeeAccount, ApiError, UpdatePayeeAccountInput> =>
  useSaveAccount<UpdatePayeeAccountInput>(
    async (input) =>
      (
        await apiRequest<{ account: AdminPayeeAccount }>('PATCH', `${PATH}/${accountId}`, {
          body: input,
        })
      ).data.account
  );

export interface PayeeAccountSaveError {
  /** Stands under the number field, for an answer about the number the admin just typed. */
  value?: string;
  /** Stands over the form, for everything else. */
  banner: string | null;
}

/**
 * Where a failed save belongs. A second account with the same number answers ALREADY_EXISTS, and
 * that is about one field, not about the whole form.
 */
export function payeeAccountSaveError(error: ApiError | null): PayeeAccountSaveError {
  if (!error) return { banner: null };
  const message = friendlyMessage(error, 'We could not save this account. Please try again.');
  return getErrorCodeInfo(error.code)?.target === 'field'
    ? { value: message, banner: null }
    : { banner: message };
}
