import { useState } from 'react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import {
  payeeAccountErrors,
  payeeAccountSchema,
  type PayeeAccountErrors,
  type PayeeAccountInput,
} from '@/schemas/admin.schemas';
import type { AdminPayeeAccount } from '@/types';
import {
  payeeAccountSaveError,
  useUpdatePayeeAccount,
} from '@/features/admin/hooks/usePayeeAccounts';
import { providerLabel } from './labels';
import PayeeAccountFields from './PayeeAccountFields';

const toValues = (account: AdminPayeeAccount): PayeeAccountInput => ({
  value: account.value,
  holderName: account.holderName,
  label: account.label ?? '',
  enabled: account.enabled,
});

/** EP-P3. Changes one account. An empty label clears the one that is stored. */
export default function EditPayeeAccountDialog({
  account,
}: {
  account: AdminPayeeAccount;
}): React.JSX.Element {
  const update = useUpdatePayeeAccount(account.id);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<PayeeAccountInput>(() => toValues(account));
  const [errors, setErrors] = useState<PayeeAccountErrors>({});
  const saveError = payeeAccountSaveError(update.error);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    // Opening starts from what the server last sent, never from an abandoned edit.
    setValues(toValues(account));
    setErrors({});
    update.reset();
  };

  const handleConfirm = () => {
    if (update.isPending) return;
    const parsed = payeeAccountSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(payeeAccountErrors(parsed.error));
      return;
    }
    setErrors({});
    update.mutate(
      {
        value: parsed.data.value,
        holderName: parsed.data.holderName,
        label: parsed.data.label || null,
        enabled: parsed.data.enabled,
      },
      { onSuccess: () => setOpen(false) }
    );
  };

  const bank = providerLabel(account.provider);

  return (
    <>
      <Button type="button" variant="outline" onClick={() => handleOpenChange(true)}>
        Edit
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={handleOpenChange}
        title={`Edit the ${bank} account`}
        description="Payments are checked against these details from now on."
        confirmLabel="Save"
        cancelLabel="Cancel"
        isPending={update.isPending}
        errorMessage={saveError.banner}
        onConfirm={handleConfirm}
      >
        <PayeeAccountFields
          method={account.method}
          values={values}
          errors={{ ...errors, value: errors.value ?? saveError.value }}
          disabled={update.isPending}
          onChange={setValues}
        />
      </ConfirmDialog>
    </>
  );
}
