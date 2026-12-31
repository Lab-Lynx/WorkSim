import { useEffect } from 'react';
import { CopyButton } from '@/components/common/CopyButton';
import { INTENT_COUNTDOWN_TICK_MS } from '@/config/app.config';
import { PAYMENT_METHOD_NAMES } from '@/content/billing';
import { useNow } from '@/hooks/useNow';
import { formatAmount, formatCountdown } from '@/lib/format';
import type { PaymentIntent } from '@/types';

export interface PaymentIntentCardProps {
  intent: PaymentIntent;
  onExpire: () => void;
}

/** What to send, and to which account. */
export default function PaymentIntentCard({
  intent,
  onExpire,
}: PaymentIntentCardProps): React.JSX.Element {
  const now = useNow(INTENT_COUNTDOWN_TICK_MS);
  const isExpired = intent.expiresAt !== null && Date.parse(intent.expiresAt) <= now;

  useEffect(() => {
    if (isExpired) onExpire();
  }, [isExpired, onExpire]);

  // The amount is copied without the currency, so it can go straight into the bank app.
  const rows = [
    { label: 'Amount', value: formatAmount(intent.amount, intent.currency), copy: intent.amount },
    { label: 'Name', value: intent.payee?.name, copy: intent.payee?.name },
    { label: 'Account', value: intent.payee?.account, copy: intent.payee?.account },
    { label: 'Your code', value: intent.code, copy: intent.code },
  ];

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Send the exact amount with {PAYMENT_METHOD_NAMES[intent.method]} to this account. Write your
        code as the reason if you can.
      </p>
      <p className="text-sm text-muted-foreground">
        {intent.method === 'cbe'
          ? 'Pay CBE to CBE only — a transfer from another bank cannot be checked automatically. If you paid by USSD, use the FT… code from your CBE SMS as the reference.'
          : 'Pay Telebirr to Telebirr only — a transfer from another bank or wallet cannot be checked automatically.'}
      </p>
      <dl className="divide-y divide-border rounded-xl border border-border bg-background">
        {rows.map(
          ({ label, value, copy }) =>
            value &&
            copy && (
              <div key={label} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="font-medium break-words">{value}</dd>
                </div>
                <CopyButton text={copy} label={`Copy ${label.toLowerCase()}`} />
              </div>
            )
        )}
      </dl>
      {intent.expiresAt && (
        <p className="text-sm text-muted-foreground">
          This request ends in{' '}
          <span className="font-mono font-medium text-foreground">
            {formatCountdown(intent.expiresAt, now)}
          </span>
        </p>
      )}
    </div>
  );
}
