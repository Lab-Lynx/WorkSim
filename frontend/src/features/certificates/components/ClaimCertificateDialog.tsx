import { useId, useState } from 'react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { VerifiedGate } from '@/features/layout/components/VerifiedGate';
import { useMe } from '@/hooks/auth/useMe';
import { friendlyMessage } from '@/lib/api/friendly-error';
import { claimCertificateSchema } from '@/schemas/certificate.schemas';
import { useClaimCertificate } from '../hooks/useClaimCertificate';

export default function ClaimCertificateDialog(): React.JSX.Element {
  const fieldId = useId();
  const { data: me } = useMe();
  const claim = useClaimCertificate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    setName(me?.name ?? '');
    setFieldError(null);
    claim.reset();
  };

  const handleClaim = () => {
    if (claim.isPending) return;
    const parsed = claimCertificateSchema.safeParse({ displayName: name });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Check the name');
      return;
    }
    setFieldError(null);
    claim.mutate(parsed.data, { onSuccess: () => setOpen(false) });
  };

  return (
    <>
      <VerifiedGate>
        {(isBlocked) => (
          <Button type="button" disabled={isBlocked} onClick={() => handleOpenChange(true)}>
            Claim your certificate
          </Button>
        )}
      </VerifiedGate>
      <ConfirmDialog
        open={open}
        onOpenChange={handleOpenChange}
        title="Claim your certificate"
        description="Everybody with the link can see this name. You cannot change it later, so check it now."
        confirmLabel="Claim certificate"
        cancelLabel="Not now"
        isPending={claim.isPending}
        errorMessage={
          claim.error
            ? friendlyMessage(claim.error, 'We could not create your certificate. Please try again.')
            : null
        }
        onConfirm={handleClaim}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor={fieldId}>Name on the certificate</Label>
          <Input
            id={fieldId}
            autoComplete="name"
            value={name}
            readOnly={claim.isPending}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? `${fieldId}-error` : undefined}
          />
          {fieldError && (
            <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive">
              {fieldError}
            </p>
          )}
        </div>
      </ConfirmDialog>
    </>
  );
}
