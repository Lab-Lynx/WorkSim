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
      className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[#e07a4b]/35 bg-card/95 p-3.5 text-sm text-card-foreground shadow-lg backdrop-blur-md"
    >
      <Icon className="mt-0.5 size-4 shrink-0 text-[#e07a4b]" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <p role="status" className="leading-snug text-pretty">
          {hasAccess
            ? `Your pass ends on ${formatDate(subscription.currentPeriodEnd)}.`
            : 'Your pass has ended. Your tickets, history and certificate are still here.'}
        </p>
        <Link to={ROUTES.BILLING} className="inline-block text-xs font-medium underline underline-offset-4">
          Renew
        </Link>
      </div>
    </aside>
  );
}
