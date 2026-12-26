import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { ROUTES } from '@/constants';
import { formatDate } from '@/lib/format';
import type { AdminUser } from '@/types';
import AdminTable from './AdminTable';

const sum = (counts: Record<string, number>) =>
  Object.values(counts).reduce((total, count) => total + count, 0);

export default function AdminUsersTable({ users }: { users: AdminUser[] }): React.JSX.Element {
  return (
    <AdminTable
      caption="Users"
      columns={['User', 'Status', 'Pass ends', 'Tickets done', 'Certificate']}
    >
      {users.map((user) => (
        <tr key={user.id} className="hover:bg-muted/50">
          <td>
            <Link
              to={ROUTES.ADMIN_USER.replace(':userId', user.id)}
              className="font-medium underline-offset-4 hover:underline"
            >
              {user.name ?? user.email}
            </Link>
            {user.name && <p className="text-xs text-muted-foreground">{user.email}</p>}
          </td>
          <td>
            <div className="flex flex-wrap items-center gap-1">
              {user.role === 'admin' && <Badge>Admin</Badge>}
              {user.disabled && <Badge variant="outline">Disabled</Badge>}
              {!user.verified && <Badge variant="outline">Not verified</Badge>}
              {user.role !== 'admin' && !user.disabled && user.verified && (
                <span className="text-muted-foreground">—</span>
              )}
            </div>
          </td>
          <td className="whitespace-nowrap">{formatDate(user.passEndsAt)}</td>
          <td>
            {user.ticketCounts.done ?? 0} of {sum(user.ticketCounts)}
          </td>
          <td>{user.certificate ? 'Yes' : 'No'}</td>
        </tr>
      ))}
    </AdminTable>
  );
}
