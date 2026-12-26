import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import FullPageLoader from '@/components/layout/FullPageLoader';

/** For pages that everybody can open. It never asks who the visitor is and never redirects. */
export default function PublicRoute(): React.JSX.Element {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Outlet />
    </Suspense>
  );
}
