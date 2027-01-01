import { CheckCircle2, Clock, LoaderCircle, TimerOff, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import { BILLING_TEXT } from '@/content/billing';
import { INTENT_EXPIRED_MESSAGE } from '@/lib/api/error-codes';
import { formatDate } from '@/lib/format';

export interface PaymentStatusNoticeProps {
  kind: 'verifying' | 'succeeded' | 'under_review' | 'expired' | 'rejected';
  passEndsAt?: string | null;
  /** What the reviewer wrote. Shown on `rejected`, where the user is owed a reason. */
  reviewNote?: string | null;
}

export default function PaymentStatusNotice({
  kind,
  passEndsAt = null,
  reviewNote = null,
}: PaymentStatusNoticeProps): React.JSX.Element {
  const { icon: Icon, text } = {
    verifying: { icon: LoaderCircle, text: BILLING_TEXT.verifying },
    succeeded: {
      icon: CheckCircle2,
      text: passEndsAt ? `Your pass is active until ${formatDate(passEndsAt)}.` : 'Your pass is active.',
    },
    under_review: { icon: Clock, text: BILLING_TEXT.underReview },
    expired: { icon: TimerOff, text: INTENT_EXPIRED_MESSAGE },
    rejected: { icon: XCircle, text: BILLING_TEXT.rejected },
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
      {kind === 'rejected' && (
        <>
          {reviewNote && <p className="w-full font-medium">{reviewNote}</p>}
          <p className="w-full text-muted-foreground">{BILLING_TEXT.rejectedNext}</p>
          {/* The contact form is always there, so this never depends on a support address. */}
          <Button asChild variant="outline" size="sm">
            <Link to={`${ROUTES.CONTACT}?topic=billing`}>Dispute this</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href="#pay-again">Submit again</a>
          </Button>
        </>
      )}
    </div>
  );
}
