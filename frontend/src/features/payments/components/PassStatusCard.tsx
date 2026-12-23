import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatAmount, formatDate } from '@/lib/format';
import type { PaymentInfo } from '@/types';

export interface PassStatusCardProps {
  info: PaymentInfo;
  /** Null while the user already has the payment part open. */
  onRenew: (() => void) | null;
}

export default function PassStatusCard({ info, onRenew }: PassStatusCardProps): React.JSX.Element {
  const freeLeft = Math.max(0, info.freeTicketsTotal - info.freeTicketsUsed);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-col items-start gap-2">
        <Badge variant="secondary">{info.activePassEndsAt ? 'Active' : 'No active pass'}</Badge>
        <p className="text-sm text-muted-foreground">
          {info.activePassEndsAt
            ? `Your pass is active until ${formatDate(info.activePassEndsAt)}. It does not renew by itself.`
            : freeLeft > 0
              ? `You have ${freeLeft} of ${info.freeTicketsTotal} free tickets left.`
              : 'You used all your free tickets. Get a pass to continue.'}
        </p>
        {info.activePassEndsAt && info.price && (
          <p className="text-sm text-muted-foreground">
            Renew for {formatAmount(info.price, info.currency)}. {info.durationDays} days are added to
            the end of your pass.
          </p>
        )}
      </div>
      {info.activePassEndsAt && onRenew && (
        <Button type="button" variant="outline" onClick={onRenew}>
          Renew
        </Button>
      )}
    </div>
  );
}
