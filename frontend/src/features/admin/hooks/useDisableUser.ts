import { queryKeys } from '@/lib/query-keys';
import type { ReasonInput } from '@/schemas/admin.schemas';
import { useAdminAction } from './useAdminAction';

/** EP-47. The user is signed out everywhere. */
export const useDisableUser = (userId: string) =>
  useAdminAction<ReasonInput>(`/admin/users/${userId}/disable`, ({ reason }) => ({ reason }), [
    queryKeys.admin.userLists,
    queryKeys.admin.user(userId),
  ]);
