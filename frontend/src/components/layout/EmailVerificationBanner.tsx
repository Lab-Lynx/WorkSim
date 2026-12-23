import { useState } from 'react';
import { MailWarning, X } from 'lucide-react';
import { useMe } from '@/hooks/auth/useMe';
import { useResendVerification } from '@/hooks/auth/useResendVerification';

export function EmailVerificationBanner(): React.JSX.Element | null {
  const { data: user, isLoading } = useMe();
  const { resend, isPending, cooldownSeconds, isCoolingDown, error, message } =
    useResendVerification();
  const [isDismissed, setIsDismissed] = useState(false);

  if (isLoading || !user || user.emailVerifiedAt || isDismissed) return null;

  const resendLabel = isPending
    ? 'Sending…'
    : isCoolingDown
      ? `Resend in ${cooldownSeconds}s`
      : 'Resend email';

  return (
    <div
      role="region"
      aria-label="Email verification"
      className="relative flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-border bg-brand-soft px-12 py-2.5 text-center text-sm"
    >
      <MailWarning className="size-4 shrink-0 text-brand" aria-hidden="true" />
      <p className="min-w-0 break-words">
        Please verify your email. We sent a link to <strong className="font-medium">{user.email}</strong>.
      </p>
      <button
        type="button"
        onClick={() => void resend(user.email)}
        disabled={isPending || isCoolingDown}
        className="font-medium underline underline-offset-4 disabled:text-muted-foreground disabled:no-underline"
      >
        {resendLabel}
      </button>
      <p role="status" className="empty:hidden">
        {error ? <span className="text-destructive">{error.message}</span> : message}
      </p>
      <button
        type="button"
        onClick={() => setIsDismissed(true)}
        className="absolute top-1.5 right-3 inline-flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
        aria-label="Close notification"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
