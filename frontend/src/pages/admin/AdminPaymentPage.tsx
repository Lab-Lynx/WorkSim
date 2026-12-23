import { Link, useParams } from 'react-router-dom';
import PageHeading from '@/components/common/PageHeading';
import StatusBadge from '@/components/common/StatusBadge';
import { ROUTES } from '@/constants';
import AdminTable from '@/features/admin/components/AdminTable';
import ApproveRejectDialogs from '@/features/admin/components/ApproveRejectDialogs';
import DetailState, { DetailList } from '@/features/admin/components/DetailState';
import { ATTEMPT_LABELS, PROVIDER_LABELS } from '@/features/admin/components/labels';
import { useAdminPayment } from '@/features/admin/hooks/useAdminPayment';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatAmount, formatDateTime } from '@/lib/format';

export default function AdminPaymentPage(): React.JSX.Element {
  useDocumentTitle('Admin payment');
  const { paymentId = '' } = useParams();
  const query = useAdminPayment(paymentId);

  return (
    <DetailState query={query} backTo={ROUTES.ADMIN_PAYMENTS} backLabel="All payments">
      {(payment) => {
        const amount = formatAmount(payment.amount, payment.currency);
        const name = payment.user.name ?? payment.user.email;
        return (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <PageHeading description={<StatusBadge domain="payment" status={payment.status} />}>
                {amount} from {name}
              </PageHeading>
              <ApproveRejectDialogs
                paymentId={payment.id}
                canDecide={payment.status === 'under_review'}
                summary={`${amount} from ${name}`}
              />
            </div>
            <DetailList
              title="Payment"
              rows={[
                [
                  'User',
                  <Link
                    key="user"
                    to={ROUTES.ADMIN_USER.replace(':userId', payment.user.id)}
                    className="underline underline-offset-4"
                  >
                    {payment.user.email}
                  </Link>,
                ],
                ['Method', PROVIDER_LABELS[payment.provider]],
                [
                  'Reference',
                  payment.reference && <span className="font-mono">{payment.reference}</span>,
                ],
                ['Code', payment.intentCode],
                ['Payer name', payment.payerName],
                [
                  'Paid too much',
                  payment.overpaidBy && formatAmount(payment.overpaidBy, payment.currency),
                ],
                ['Created', formatDateTime(payment.createdAt)],
                ['Paid', formatDateTime(payment.paidAt)],
                ['Reviewed', formatDateTime(payment.reviewedAt)],
                ['Review note', payment.reviewNote],
              ]}
            />
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold">Checks</h2>
              {payment.attempts.length === 0 ? (
                <p className="text-sm text-muted-foreground">The user did not send a reference.</p>
              ) : (
                <AdminTable caption="Checks" columns={['Time', 'Reference', 'Result']}>
                  {payment.attempts.map((attempt) => (
                    <tr key={attempt.id}>
                      <td className="whitespace-nowrap">{formatDateTime(attempt.createdAt)}</td>
                      <td className="font-mono text-xs">{attempt.reference}</td>
                      <td>{ATTEMPT_LABELS[attempt.outcome] ?? attempt.outcome}</td>
                    </tr>
                  ))}
                </AdminTable>
              )}
            </section>
          </>
        );
      }}
    </DetailState>
  );
}
