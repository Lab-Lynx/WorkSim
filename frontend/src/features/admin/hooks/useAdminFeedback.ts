import { useCursorPages } from '@/hooks/useCursorPages';
import { queryKeys } from '@/lib/query-keys';
import type { AdminFeedback } from '@/types';

/** EP-57. The message is text from a user. Never render it as HTML. */
export const useAdminFeedback = () =>
  useCursorPages<AdminFeedback>(queryKeys.admin.feedback, '/admin/feedback');
