import { queryKeys } from '@/lib/query-keys';
import type { ApproveNoteInput } from '@/schemas/admin.schemas';
import { useAdminAction } from './useAdminAction';

/** EP-43. The note is optional. */
export const useApprovePayment = (paymentId: string) =>
  useAdminAction<ApproveNoteInput>(`/admin/payments/${paymentId}/approve`, ({ note }) => ({ note: note || undefined }), [
    queryKeys.admin.paymentLists,
    queryKeys.admin.payment(paymentId),
  ]);
