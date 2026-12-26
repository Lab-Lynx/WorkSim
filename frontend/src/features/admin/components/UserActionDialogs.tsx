import { z } from 'zod';
import { reasonSchema } from '@/schemas/admin.schemas';
import type { AdminUserDetail } from '@/types';
import { useDisableUser } from '../hooks/useDisableUser';
import { useEnableUser } from '../hooks/useEnableUser';
import { useRevokeCertificate } from '../hooks/useRevokeCertificate';
import ReasonDialog from './ReasonDialog';

const optionalReasonSchema = z.object({ reason: z.string().trim().max(500).optional() });

export default function UserActionDialogs({ user }: { user: AdminUserDetail }): React.JSX.Element {
  const disable = useDisableUser(user.id);
  const enable = useEnableUser(user.id);
  const revoke = useRevokeCertificate(user.certificate?.id ?? '', user.id);
  const who = user.name ? `${user.name} (${user.email})` : user.email;

  return (
    <div className="flex flex-wrap gap-3">
      {user.disabled ? (
        <ReasonDialog
          action="Enable user"
          title="Enable this user?"
          description={`${who} can log in again.`}
          fieldLabel="Reason (optional)"
          schema={optionalReasonSchema}
          toInput={(reason) => ({ reason })}
          mutation={enable}
        />
      ) : (
        <ReasonDialog
          action="Disable user"
          title="Disable this user?"
          description={`${who} is logged out everywhere and cannot log in.`}
          fieldLabel="Reason"
          schema={reasonSchema}
          toInput={(reason) => ({ reason })}
          mutation={disable}
          destructive
        />
      )}
      {user.certificate?.status === 'valid' && (
        <ReasonDialog
          action="Revoke certificate"
          title="Revoke this certificate?"
          description={`The public page of ${who} will say that the certificate is revoked. Your reason stays private.`}
          fieldLabel="Reason"
          schema={reasonSchema}
          toInput={(reason) => ({ reason })}
          mutation={revoke}
          destructive
        />
      )}
    </div>
  );
}
