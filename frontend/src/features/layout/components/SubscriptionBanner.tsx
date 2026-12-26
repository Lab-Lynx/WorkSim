import { AlertCircle, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { useNow } from '@/hooks/useNow';
import { useSubscription } from '@/hooks/billing/useSubscription';
import { formatDate } from '@/lib/format';

/** The same number of days as RENEWAL_REMINDER_DAYS in the backend. */
const REMINDER_MS = 7 * 24 * 60 * 60 * 1000;
const CLOCK_TICK_MS = 60_000;

/** Tells the user that the pass ends soon, or that it ended (FR-74). */
export function SubscriptionBanner(): React.JSX.Element | null {
  const { data } = useSubscription();
  const now = useNow(CLOCK_TICK_MS);
  if (!data?.subscription) return null;

  const { hasAccess, subscription } = data;
  const isEndingSoon = Date.parse(subscription.currentPeriodEnd) - now <= REMINDER_MS;
  if (hasAccess && !isEndingSoon) return null;

  const Icon = hasAccess ? Clock : AlertCircle;
  return (
    <aside
      aria-label="Your pass"
      className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-border bg-brand-soft px-4 py-2.5 text-center text-sm"
    >
      <Icon className="size-4 shrink-0 text-brand" aria-hidden="true" />
      <p role="status">
        {hasAccess
          ? `Your pass ends on ${formatDate(subscription.currentPeriodEnd)}.`
          : 'Your pass has ended. Your tickets, history and certificate are still here.'}
      </p>
      <Link to={ROUTES.BILLING} className="font-medium underline underline-offset-4">
        Renew
      </Link>
    </aside>
  );
}
