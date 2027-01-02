import { useCursorPages } from '@/hooks/useCursorPages';
import { queryKeys } from '@/lib/query-keys';
import type { AdminContactMessage } from '@/types';

/** EP-66. The message is text a visitor typed. Never render it as HTML. */
export const useAdminContactMessages = () =>
  useCursorPages<AdminContactMessage>(queryKeys.admin.contactMessages, '/admin/contact-messages');
