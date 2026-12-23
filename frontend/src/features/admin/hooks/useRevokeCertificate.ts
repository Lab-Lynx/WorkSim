import { queryKeys } from '@/lib/query-keys';
import type { ReasonInput } from '@/schemas/admin.schemas';
import { useAdminAction } from './useAdminAction';

/** EP-49. The public page shows the certificate as revoked. The reason stays private. */
export const useRevokeCertificate = (certificateId: string, userId: string) =>
  useAdminAction<ReasonInput>(
    `/admin/certificates/${certificateId}/revoke`,
    ({ reason }) => ({ reason }),
    [queryKeys.admin.userLists, queryKeys.admin.user(userId)]
  );
