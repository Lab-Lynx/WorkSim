import { useCursorPages } from '@/hooks/useCursorPages';
import { queryKeys } from '@/lib/query-keys';
import type { AdminUser } from '@/types';

/** EP-45. `q` searches name and email. An empty text shows everyone. */
export const useAdminUsers = (q = '') => {
  const search = q.trim();
  return useCursorPages<AdminUser>(queryKeys.admin.users(search), '/admin/users', {
    q: search || undefined,
  });
};
