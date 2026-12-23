import SubmitButton from '@/components/common/SubmitButton';
import { BILLING_TEXT, PAYMENT_METHOD_NAMES } from '@/content/billing';
import type { PaymentMethod, PaymentMethodInfo } from '@/types';

export interface PaymentMethodPickerProps {
  methods: PaymentMethodInfo[];
  /** The method whose request is on its way. */
  pendingMethod: PaymentMethod | null;
  /** Why nobody can pay now, for example an email that is not verified. */
  disabledReason: string | null;
  onChoose: (method: PaymentMethod) => void;
}

export default function PaymentMethodPicker({
  methods,
  pendingMethod,
  disabledReason,
  onChoose,
}: PaymentMethodPickerProps): React.JSX.Element {
  const enabled = methods.filter((method) => method.enabled);

  if (enabled.length === 0) {
    return <p className="text-sm text-muted-foreground">{BILLING_TEXT.noMethods}</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {enabled.map(({ method }) => (
          <SubmitButton
            key={method}
            type="button"
            isPending={pendingMethod === method}
            pendingLabel="Opening your request…"
            disabled={disabledReason !== null || pendingMethod !== null}
            onClick={() => onChoose(method)}
          >
            Pay with {PAYMENT_METHOD_NAMES[method]}
          </SubmitButton>
        ))}
      </div>
      {disabledReason && <p className="text-sm text-muted-foreground">{disabledReason}</p>}
    </div>
  );
}
