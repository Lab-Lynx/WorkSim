import { useState } from 'react';
import FormRootError from '@/components/common/FormRootError';
import SubmitButton from '@/components/common/SubmitButton';
import { PAYMENT_METHOD_NAMES } from '@/content/billing';
import {
  emptyPayeeAccount,
  payeeAccountErrors,
  payeeAccountSchema,
  type PayeeAccountErrors,
  type PayeeAccountInput,
} from '@/schemas/admin.schemas';
import type { PaymentMethod } from '@/types';
import {
  payeeAccountSaveError,
  useCreatePayeeAccount,
} from '@/features/admin/hooks/usePayeeAccounts';
import FilterSelect from './FilterSelect';
import PayeeAccountFields from './PayeeAccountFields';

const BANKS = Object.entries(PAYMENT_METHOD_NAMES).map(([value, label]) => ({ value, label }));
const isMethod = (value: string): value is PaymentMethod =>
  Object.hasOwn(PAYMENT_METHOD_NAMES, value);

/** EP-P2. Adds one account users can pay into. The bank decides the kind, so nobody sends it. */
export default function AddPayeeAccountForm(): React.JSX.Element {
  const create = useCreatePayeeAccount();
  const [method, setMethod] = useState<PaymentMethod>('cbe');
  const [values, setValues] = useState<PayeeAccountInput>(emptyPayeeAccount);
  const [errors, setErrors] = useState<PayeeAccountErrors>({});
  const saveError = payeeAccountSaveError(create.error);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (create.isPending) return;
    const parsed = payeeAccountSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(payeeAccountErrors(parsed.error));
      return;
    }
    setErrors({});
    create.mutate(
      {
        provider: `manual_${method}`,
        value: parsed.data.value,
        holderName: parsed.data.holderName,
        label: parsed.data.label || undefined,
        enabled: parsed.data.enabled,
      },
      { onSuccess: () => setValues(emptyPayeeAccount) }
    );
  };

  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
      <FormRootError message={saveError.banner} />
      <FilterSelect
        label="Bank"
        value={method}
        options={BANKS}
        onChange={(next) => {
          if (isMethod(next)) setMethod(next);
        }}
      />
      <PayeeAccountFields
        method={method}
        values={values}
        errors={{ ...errors, value: errors.value ?? saveError.value }}
        disabled={create.isPending}
        onChange={setValues}
      />
      <SubmitButton isPending={create.isPending} pendingLabel="Adding…" className="self-start">
        Add account
      </SubmitButton>
    </form>
  );
}
