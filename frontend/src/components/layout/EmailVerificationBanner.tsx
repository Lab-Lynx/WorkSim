import { useMe } from '@/hooks/auth/useMe';
import { useResendVerification } from '@/hooks/auth/useResendVerification';

/** Stays on every page until the email is verified (FR-60), so it has no close button. */
export function EmailVerificationBanner(): React.JSX.Element | null {
  const { data: user } = useMe();
  const { resend, isPending, cooldownSeconds, isCoolingDown, error, message } =
    useResendVerification();

  if (!user || user.emailVerifiedAt) return null;

  return (
    <div
      role="region"
      aria-label="Email verification"
      className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-brand-soft px-4 py-2.5 text-sm text-foreground"
    >
      <p>
        Please verify your email address. We sent a link to <strong>{user.email}</strong>.
        <span role="status" className="ml-2 font-medium empty:hidden">
          {error ? <span className="text-destructive">{error.message}</span> : message}
        </span>
      </p>
      <button
        type="button"
        onClick={() => void resend(user.email)}
        disabled={isPending || isCoolingDown}
        className="rounded-full bg-brand-strong px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-strong/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
      >
        {isPending ? 'Sending…' : isCoolingDown ? `Resend in ${cooldownSeconds}s` : 'Resend email'}
      </button>
    </div>
  );
}
