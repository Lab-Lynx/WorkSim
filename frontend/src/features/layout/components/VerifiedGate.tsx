import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { useMe } from '@/hooks/auth/useMe';

/**
 * For an action that the server refuses until the email is verified. The button gets
 * `isBlocked`, and the reason is on the page, because a disabled button cannot explain itself.
 */
export function VerifiedGate({ children }: { children: (isBlocked: boolean) => ReactNode }) {
  const { data: user } = useMe();
  // While the user loads, the server still decides.
  const isBlocked = user?.emailVerifiedAt === null;

  return (
    <>
      {children(isBlocked)}
      {isBlocked && (
        <p className="text-sm text-muted-foreground">
          Verify your email first.{' '}
          <Link to={ROUTES.VERIFY_EMAIL} className="text-foreground underline underline-offset-4">
            Send me a new link
          </Link>
        </p>
      )}
    </>
  );
}
