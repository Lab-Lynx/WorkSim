import { useCursorPages } from '@/hooks/useCursorPages';
import { queryKeys } from '@/lib/query-keys';
import type { AdminPayment, PaymentStatus } from '@/types';

/** EP-41. Opens with the payments that wait for a person. */
export const useAdminPayments = (status: PaymentStatus = 'under_review') =>
  useCursorPages<AdminPayment>(queryKeys.admin.payments(status), '/admin/payments', { status });
