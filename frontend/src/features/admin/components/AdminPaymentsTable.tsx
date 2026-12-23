import { Link } from 'react-router-dom';
import StatusBadge from '@/components/common/StatusBadge';
import { ROUTES } from '@/constants';
import { formatAmount, formatDateTime } from '@/lib/format';
import type { AdminPayment } from '@/types';
import AdminTable from './AdminTable';
import { PROVIDER_LABELS } from './labels';

export default function AdminPaymentsTable({
  payments,
}: {
  payments: AdminPayment[];
}): React.JSX.Element {
  return (
    <AdminTable
      caption="Payments"
      columns={['User', 'Method', 'Amount', 'Status', 'Reference', 'Created']}
    >
      {payments.map((payment) => (
        <tr key={payment.id} className="hover:bg-muted/50">
          <td>
            <Link
              to={ROUTES.ADMIN_PAYMENT.replace(':paymentId', payment.id)}
              className="font-medium underline-offset-4 hover:underline"
            >
              {payment.user.name ?? payment.user.email}
            </Link>
            {payment.user.name && (
              <p className="text-xs text-muted-foreground">{payment.user.email}</p>
            )}
          </td>
          <td>{PROVIDER_LABELS[payment.provider]}</td>
          <td className="whitespace-nowrap">{formatAmount(payment.amount, payment.currency)}</td>
          <td className="whitespace-nowrap">
            <StatusBadge domain="payment" status={payment.status} />
          </td>
          <td className="font-mono text-xs">{payment.reference ?? '—'}</td>
          <td className="whitespace-nowrap text-muted-foreground">
            {formatDateTime(payment.createdAt)}
          </td>
        </tr>
      ))}
    </AdminTable>
  );
}
