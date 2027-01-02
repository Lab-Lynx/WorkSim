import { NavLink, Outlet } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { cn } from '@/lib/utils';

const links = [
  { to: ROUTES.ADMIN, label: 'Overview', end: true },
  { to: ROUTES.ADMIN_PAYMENTS, label: 'Payments' },
  { to: ROUTES.ADMIN_PAYEE_ACCOUNTS, label: 'Payee accounts' },
  { to: ROUTES.ADMIN_USERS, label: 'Users' },
  { to: ROUTES.ADMIN_AUDIT, label: 'Audit log' },
  { to: ROUTES.ADMIN_FEEDBACK, label: 'Feedback' },
];

export default function AdminLayout(): React.JSX.Element {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <nav aria-label="Admin" className="flex flex-wrap gap-1 border-b border-border pb-3">
        {links.map(({ to, label, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'rounded-full px-3.5 py-1.5 text-sm transition-colors',
                isActive
                  ? 'bg-secondary font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
