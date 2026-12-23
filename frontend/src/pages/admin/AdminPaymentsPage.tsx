import { useSearchParams } from 'react-router-dom';
import PageHeading from '@/components/common/PageHeading';
import AdminPaymentsTable from '@/features/admin/components/AdminPaymentsTable';
import CursorList from '@/features/admin/components/CursorList';
import FilterSelect from '@/features/admin/components/FilterSelect';
import { PAYMENT_STATUS_LABELS } from '@/features/admin/components/labels';
import { useAdminPayments } from '@/features/admin/hooks/useAdminPayments';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import type { PaymentStatus } from '@/types';

const options = Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => ({ value, label }));
const isStatus = (value: string | null): value is PaymentStatus =>
  value !== null && Object.hasOwn(PAYMENT_STATUS_LABELS, value);

export default function AdminPaymentsPage(): React.JSX.Element {
  useDocumentTitle('Admin payments');
  // In the address, so the filter is still there when the admin comes back from a payment.
  const [params, setParams] = useSearchParams();
  const requested = params.get('status');
  const status = isStatus(requested) ? requested : 'under_review';
  const payments = useAdminPayments(status);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeading>Payments</PageHeading>
        <FilterSelect
          label="Status"
          value={status}
          options={options}
          onChange={(value) => setParams({ status: value }, { replace: true })}
        />
      </div>
      <CursorList
        query={payments}
        name="payments"
        emptyTitle={
          status === 'under_review' ? 'No payment waits for you.' : 'No payments with this status.'
        }
      >
        {(rows) => <AdminPaymentsTable payments={rows} />}
      </CursorList>
    </>
  );
}
