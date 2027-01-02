import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PAYMENT_METHOD_NAMES } from '@/content/billing';
import type { PayeeAccountErrors, PayeeAccountInput } from '@/schemas/admin.schemas';
import type { PaymentMethod } from '@/types';
import { PAYEE_KIND_BY_METHOD, PAYEE_KIND_LABELS } from './labels';

export interface PayeeAccountFieldsProps {
  /** The bank this account belongs to. It decides the words on the number field. */
  method: PaymentMethod | null;
  values: PayeeAccountInput;
  errors: PayeeAccountErrors;
  disabled: boolean;
  onChange: (values: PayeeAccountInput) => void;
}

/** The fields of a receiving account. The same ones when an admin adds one and when one changes. */
export default function PayeeAccountFields({
  method,
  values,
  errors,
  disabled,
  onChange,
}: PayeeAccountFieldsProps): React.JSX.Element {
  const id = useId();
  const kind = method ? PAYEE_KIND_BY_METHOD[method] : null;
  const bank = method ? PAYMENT_METHOD_NAMES[method] : null;
  // Only a hint. The server reads the kind from the bank, and this form never sends it.
  const valueHint =
    kind && bank
      ? kind === 'phone'
        ? `${bank} takes money on a phone number.`
        : `${bank} takes money on a bank account number.`
      : null;
  const set = (patch: Partial<PayeeAccountInput>) => onChange({ ...values, ...patch });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-value`}>
          {kind ? PAYEE_KIND_LABELS[kind] : 'Account or phone number'}
        </Label>
        <Input
          id={`${id}-value`}
          value={values.value}
          readOnly={disabled}
          autoComplete="off"
          spellCheck={false}
          className="font-mono"
          aria-invalid={errors.value ? true : undefined}
          aria-describedby={errors.value ? `${id}-value-error` : `${id}-value-hint`}
          onChange={(event) => set({ value: event.target.value })}
        />
        {errors.value ? (
          <p id={`${id}-value-error`} role="alert" className="text-sm text-destructive">
            {errors.value}
          </p>
        ) : (
          valueHint && (
            <p id={`${id}-value-hint`} className="text-xs text-muted-foreground">
              {valueHint}
            </p>
          )
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-holder`}>Name on the account</Label>
        <Input
          id={`${id}-holder`}
          value={values.holderName}
          readOnly={disabled}
          aria-invalid={errors.holderName ? true : undefined}
          aria-describedby={errors.holderName ? `${id}-holder-error` : undefined}
          onChange={(event) => set({ holderName: event.target.value })}
        />
        {errors.holderName && (
          <p id={`${id}-holder-error`} role="alert" className="text-sm text-destructive">
            {errors.holderName}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-label`}>Label (optional)</Label>
        <Input
          id={`${id}-label`}
          value={values.label}
          readOnly={disabled}
          placeholder="For example: CBE main"
          aria-invalid={errors.label ? true : undefined}
          aria-describedby={errors.label ? `${id}-label-error` : `${id}-label-hint`}
          onChange={(event) => set({ label: event.target.value })}
        />
        {errors.label ? (
          <p id={`${id}-label-error`} role="alert" className="text-sm text-destructive">
            {errors.label}
          </p>
        ) : (
          <p id={`${id}-label-hint`} className="text-xs text-muted-foreground">
            Only admins see this. It tells two accounts of the same bank apart.
          </p>
        )}
      </div>

      <div className="flex items-center gap-2">
        <input
          id={`${id}-enabled`}
          type="checkbox"
          checked={values.enabled}
          disabled={disabled}
          className="size-4 rounded border-input accent-primary"
          onChange={(event) => set({ enabled: event.target.checked })}
        />
        <Label htmlFor={`${id}-enabled`}>Take payments into this account</Label>
      </div>
    </div>
  );
}
