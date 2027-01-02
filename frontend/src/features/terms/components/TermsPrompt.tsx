import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import PageHeading from '@/components/common/PageHeading';
import SubmitButton from '@/components/common/SubmitButton';
import { Button } from '@/components/ui/button';
import { TERMS_VERSION } from '@/config/app.config';
import { ROUTES } from '@/constants';
import { useLogout } from '@/hooks/auth/useLogout';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ERROR_CODES } from '@/lib/api/error-codes';
import { friendlyMessage } from '@/lib/api/friendly-error';
import { useAcceptTerms } from '../hooks/useAcceptTerms';

const link = 'font-medium text-foreground underline underline-offset-4';

export default function TermsPrompt(): React.JSX.Element {
  useDocumentTitle('Terms');
  const checkboxId = useId();
  const [isChecked, setIsChecked] = useState(false);
  const [needsCheck, setNeedsCheck] = useState(false);
  const accept = useAcceptTerms();
  const logout = useLogout();
  const error = accept.error ?? logout.error;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (accept.isPending) return;
    setNeedsCheck(!isChecked);
    if (isChecked) accept.mutate(TERMS_VERSION);
  };

  return (
    <main className="flex min-h-svh items-center justify-center bg-background p-4 text-foreground">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex w-full max-w-lg flex-col gap-6 rounded-2xl border border-border bg-card p-6 sm:p-8"
      >
        <BrandLogo className="h-8 self-start" />
        <PageHeading description="Please read them and accept them to continue. Your work is safe and waits for you.">
          Our Terms and Privacy Policy
        </PageHeading>

        <div className="flex flex-col gap-2">
          <div className="flex items-start gap-3">
            <input
              id={checkboxId}
              type="checkbox"
              checked={isChecked}
              onChange={(event) => {
                setIsChecked(event.target.checked);
                setNeedsCheck(false);
              }}
              aria-invalid={needsCheck ? true : undefined}
              aria-describedby={needsCheck ? `${checkboxId}-error` : undefined}
              className="mt-0.5 size-5 shrink-0 accent-brand-strong"
            />
            <label htmlFor={checkboxId} className="text-sm leading-relaxed text-muted-foreground">
              I accept the{' '}
              <Link to={ROUTES.TERMS} target="_blank" className={link}>
                Terms
              </Link>{' '}
              and the{' '}
              <Link to={ROUTES.PRIVACY} target="_blank" className={link}>
                Privacy Policy
              </Link>
              .
            </label>
          </div>
          {needsCheck && (
            <p id={`${checkboxId}-error`} role="alert" className="text-sm text-destructive">
              Tick the box to continue.
            </p>
          )}
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {friendlyMessage(error, 'This did not work. Please try again.')}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          {accept.error?.code === ERROR_CODES.INVALID_TERMS_VERSION ? (
            <Button type="button" onClick={() => window.location.reload()}>
              Reload the page
            </Button>
          ) : (
            <SubmitButton isPending={accept.isPending} pendingLabel="Saving…">
              Accept and continue
            </SubmitButton>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            Log out
          </Button>
        </div>
      </form>
    </main>
  );
}
