import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';
import type { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import type { ClaimCertificateInput } from '@/schemas/certificate.schemas';
import type { ClaimedCertificate } from '@/types';

/** EP-52: claims the certificate. The name cannot be changed later. */
export function useClaimCertificate(): UseMutationResult<ClaimedCertificate, ApiError, ClaimCertificateInput> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ displayName }): Promise<ClaimedCertificate> => {
      const response = await apiRequest<{ certificate: ClaimedCertificate }>(
        'POST',
        '/certificates',
        { body: { displayName } }
      );
      return response.data.certificate;
    },
    retry: false,
    // Also after an error: NOT_ELIGIBLE and ALREADY_CERTIFIED mean that this page is out of date.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.certificateEligibility }),
        queryClient.invalidateQueries({ queryKey: queryKeys.myCertificate }),
      ]),
  });
}
