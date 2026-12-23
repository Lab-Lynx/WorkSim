import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { useMe } from '@/hooks/auth/useMe';

/**
 * The page at "/" (#656). A signed-in user goes to the dashboard. Everybody else sees the landing
 * page at once: it does not wait for the answer about the session, so the first paint stays fast.
 */
export function RootRedirect({ children }: { children: ReactNode }): React.JSX.Element {
  const { isSuccess } = useMe();
  return isSuccess ? <Navigate to={ROUTES.DASHBOARD} replace /> : <>{children}</>;
}

export default RootRedirect;
