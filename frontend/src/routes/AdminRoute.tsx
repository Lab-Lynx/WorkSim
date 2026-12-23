import { Link, Outlet } from 'react-router-dom';
import PageHeading from '@/components/common/PageHeading';
import FullPageLoader from '@/components/layout/FullPageLoader';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import { useMe } from '@/hooks/auth/useMe';

/**
 * Hides the admin pages from other users. This is only for the menu and the message: the server
 * checks every admin request itself (FR-75). It stands inside RequireAuth.
 */
export default function AdminRoute(): React.JSX.Element {
  const { data: user, isPending } = useMe();

  if (isPending) return <FullPageLoader />;
  if (user?.role !== 'admin') {
    return (
      <div className="flex flex-col items-start gap-6 py-10">
        <PageHeading description="Error 403. Your account is not an admin account.">
          Only admins can see this page
        </PageHeading>
        <Button asChild>
          <Link to={ROUTES.DASHBOARD}>Go to dashboard</Link>
        </Button>
      </div>
    );
  }
  return <Outlet />;
}
