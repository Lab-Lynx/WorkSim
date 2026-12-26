import { queryKeys } from '@/lib/query-keys';
import type { ReasonInput } from '@/schemas/admin.schemas';
import { useAdminAction } from './useAdminAction';

/** EP-44 */
export const useRejectPayment = (paymentId: string) =>
  useAdminAction<ReasonInput>(`/admin/payments/${paymentId}/reject`, ({ reason }) => ({ reason }), [
    queryKeys.admin.paymentLists,
    queryKeys.admin.payment(paymentId),
  ]);
