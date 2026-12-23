import { Link, useParams } from 'react-router-dom';
import PageHeading from '@/components/common/PageHeading';
import StatusBadge from '@/components/common/StatusBadge';
import { ROUTES } from '@/constants';
import AdminPaymentsTable from '@/features/admin/components/AdminPaymentsTable';
import AdminTable from '@/features/admin/components/AdminTable';
import DetailState, { DetailList } from '@/features/admin/components/DetailState';
import { FLAG_LABELS } from '@/features/admin/components/labels';
import UserActionDialogs from '@/features/admin/components/UserActionDialogs';
import { useAdminUser } from '@/features/admin/hooks/useAdminUser';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatDate } from '@/lib/format';

export default function AdminUserPage(): React.JSX.Element {
  useDocumentTitle('Admin user');
  const { userId = '' } = useParams();
  const query = useAdminUser(userId);

  return (
    <DetailState query={query} backTo={ROUTES.ADMIN_USERS} backLabel="All users">
      {(user) => {
        const ticketName = (id: string) =>
          user.tickets.find((ticket) => ticket.id === id)?.templateKey ?? id;
        return (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <PageHeading description={user.email}>{user.name ?? user.email}</PageHeading>
              <UserActionDialogs key={String(user.disabled)} user={user} />
            </div>
            <DetailList
              title="Account"
              rows={[
                [
                  'Status',
                  user.disabled ? `Disabled: ${user.disabledReason ?? 'no reason'}` : 'Active',
                ],
                ['Email', user.verified ? 'Verified' : 'Not verified'],
                ['Role', user.role],
                ['Pass ends', formatDate(user.passEndsAt)],
                ['Average score', user.averageScore],
                [
                  'Certificate',
                  user.certificate && (
                    <>
                      <Link
                        to={ROUTES.VERIFY_CERTIFICATE.replace(
                          ':publicId',
                          user.certificate.publicId
                        )}
                        className="underline underline-offset-4"
                      >
                        {user.certificate.publicId}
                      </Link>{' '}
                      ({user.certificate.status}, {formatDate(user.certificate.issuedAt)})
                    </>
                  ),
                ],
              ]}
            />
            {user.integrityFlags.length > 0 && (
              <section
                aria-label="Things to check"
                className="rounded-xl border border-border bg-brand-soft p-5"
              >
                <h2 className="mb-2 text-sm font-semibold">Things to check</h2>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {user.integrityFlags.map((flag) => (
                    <li key={`${flag.type}-${flag.ticketId}`}>
                      {FLAG_LABELS[flag.type] ?? flag.type}: {ticketName(flag.ticketId)}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold">Tickets</h2>
              {user.tickets.length === 0 ? (
                <p className="text-sm text-muted-foreground">No tickets yet.</p>
              ) : (
                <AdminTable caption="Tickets" columns={['Ticket', 'Level', 'Status', 'Score']}>
                  {user.tickets.map((ticket) => (
                    <tr key={ticket.id}>
                      <td>{ticket.templateKey}</td>
                      <td>{ticket.tier ?? '—'}</td>
                      <td>
                        <StatusBadge domain="ticket_status" status={ticket.status} />
                      </td>
                      <td>{ticket.finalScore ?? '—'}</td>
                    </tr>
                  ))}
                </AdminTable>
              )}
            </section>
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold">Payments</h2>
              {user.payments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No payments yet.</p>
              ) : (
                <AdminPaymentsTable payments={user.payments} />
              )}
            </section>
          </>
        );
      }}
    </DetailState>
  );
}
