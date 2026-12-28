import { Mail } from 'lucide-react';
import { useMe } from '@/hooks/auth/useMe';
import { useResendVerification } from '@/hooks/auth/useResendVerification';

/** Fixed toast-style reminder until the email is verified (FR-60), with no close button. */
export function EmailVerificationBanner(): React.JSX.Element | null {
  const { data: user } = useMe();
  const { resend, isPending, cooldownSeconds, isCoolingDown, error, message } =
    useResendVerification();

  if (!user || user.emailVerifiedAt) return null;

  return (
    <div
      role="region"
      aria-label="Email verification"
      className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[#e07a4b]/35 bg-card/95 p-3.5 text-sm text-card-foreground shadow-lg backdrop-blur-md"
    >
      <Mail className="mt-0.5 size-4 shrink-0 text-[#e07a4b]" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="leading-snug text-pretty">
          Please verify your email address. We sent a link to{' '}
          <strong className="break-all font-medium">{user.email}</strong>.
        </p>
        <p role="status" className="text-xs font-medium empty:hidden">
          {error ? <span className="text-destructive">{error.message}</span> : message}
        </p>
        <button
          type="button"
          onClick={() => void resend(user.email)}
          disabled={isPending || isCoolingDown}
          className="rounded-full bg-[#e07a4b] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#e07a4b]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          {isPending ? 'Sending…' : isCoolingDown ? `Resend in ${cooldownSeconds}s` : 'Resend email'}
        </button>
      </div>
    </div>
  );
}
