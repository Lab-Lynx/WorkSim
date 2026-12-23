import { queryKeys } from '@/lib/query-keys';
import type { ReasonInput } from '@/schemas/admin.schemas';
import { useAdminAction } from './useAdminAction';

/** EP-48. The reason is optional. */
export const useEnableUser = (userId: string) =>
  useAdminAction<Partial<ReasonInput>>(`/admin/users/${userId}/enable`, ({ reason }) => ({ reason: reason || undefined }), [
    queryKeys.admin.userLists,
    queryKeys.admin.user(userId),
  ]);
