import { Outlet } from 'react-router-dom';
import { TERMS_VERSION } from '@/config/app.config';
import { useMe } from '@/hooks/auth/useMe';
import TermsPrompt from './TermsPrompt';

/**
 * Signed-in pages stay closed until the user accepts the current Terms, or logs out (FR-107).
 * It stands inside RequireAuth, so the user is there.
 */
export default function TermsGate(): React.JSX.Element {
  const { data: user } = useMe();
  return user && user.termsVersion !== TERMS_VERSION ? <TermsPrompt /> : <Outlet />;
}
