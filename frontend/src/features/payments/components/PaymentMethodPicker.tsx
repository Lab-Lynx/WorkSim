import { useState } from 'react';
import SubmitButton from '@/components/common/SubmitButton';
import { Label } from '@/components/ui/label';
import { BILLING_TEXT, PAYMENT_METHOD_NAMES } from '@/content/billing';
import type { PaymentMethod, PaymentMethodInfo, UUID } from '@/types';

export interface PaymentMethodPickerProps {
  methods: PaymentMethodInfo[];
  /** The method whose request is on its way. */
  pendingMethod: PaymentMethod | null;
  /** Why nobody can pay now, for example an email that is not verified. */
  disabledReason: string | null;
  onChoose: (method: PaymentMethod, payeeAccountId: UUID | null) => void;
}

const SELECT =
  'h-9 w-full rounded-lg border border-input bg-muted/50 px-3 text-sm text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export default function PaymentMethodPicker({
  methods,
  pendingMethod,
  disabledReason,
  onChoose,
}: PaymentMethodPickerProps): React.JSX.Element {
  // Holds a method only once the user moved it off its first account.
  const [chosenAccounts, setChosenAccounts] = useState<Partial<Record<PaymentMethod, UUID>>>({});
  const enabled = methods.filter((method) => method.enabled);

  if (enabled.length === 0) {
    return <p className="text-sm text-muted-foreground">{BILLING_TEXT.noMethods}</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-4">
        {enabled.map(({ method, accounts = [] }) => {
          const name = PAYMENT_METHOD_NAMES[method];
          // One account needs no question, so the picker only stands for a real choice.
          const choices = accounts.length > 1 ? accounts : [];
          const selectId = `payee-account-${method}`;
          const chosen = chosenAccounts[method] ?? choices[0]?.id ?? null;

          return (
            <div key={method} className="flex min-w-56 flex-col gap-2">
              <SubmitButton
                type="button"
                isPending={pendingMethod === method}
                pendingLabel="Opening your request…"
                disabled={disabledReason !== null || pendingMethod !== null}
                onClick={() => onChoose(method, chosen)}
              >
                Pay with {name}
              </SubmitButton>
              {choices.length > 0 && (
                <>
                  <Label htmlFor={selectId} className="text-xs text-muted-foreground">
                    {name} account
                  </Label>
                  <select
                    id={selectId}
                    value={chosen ?? ''}
                    disabled={disabledReason !== null || pendingMethod !== null}
                    onChange={(event) =>
                      setChosenAccounts((current) => ({
                        ...current,
                        [method]: event.target.value as UUID,
                      }))
                    }
                    className={SELECT}
                  >
                    {choices.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.label} · {account.value}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>
          );
        })}
      </div>
      {disabledReason && <p className="text-sm text-muted-foreground">{disabledReason}</p>}
    </div>
  );
}
