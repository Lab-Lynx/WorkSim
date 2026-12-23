import { CheckCircle2, Clock, LoaderCircle, TimerOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import { BILLING_TEXT } from '@/content/billing';
import { INTENT_EXPIRED_MESSAGE } from '@/lib/api/error-codes';
import { formatDate } from '@/lib/format';

export interface PaymentStatusNoticeProps {
  kind: 'verifying' | 'succeeded' | 'under_review' | 'expired';
  passEndsAt?: string | null;
}

export default function PaymentStatusNotice({
  kind,
  passEndsAt = null,
}: PaymentStatusNoticeProps): React.JSX.Element {
  const { icon: Icon, text } = {
    verifying: { icon: LoaderCircle, text: BILLING_TEXT.verifying },
    succeeded: {
      icon: CheckCircle2,
      text: passEndsAt ? `Your pass is active until ${formatDate(passEndsAt)}.` : 'Your pass is active.',
    },
    under_review: { icon: Clock, text: BILLING_TEXT.underReview },
    expired: { icon: TimerOff, text: INTENT_EXPIRED_MESSAGE },
  }[kind];

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-4 text-sm"
    >
      <Icon
        aria-hidden="true"
        className={`size-4 shrink-0 text-brand ${kind === 'verifying' ? 'animate-spin' : ''}`}
      />
      <p className="min-w-0 flex-1">{text}</p>
      {kind === 'succeeded' && (
        <Button asChild>
          <Link to={ROUTES.DASHBOARD}>Go to dashboard</Link>
        </Button>
      )}
    </div>
  );
}
