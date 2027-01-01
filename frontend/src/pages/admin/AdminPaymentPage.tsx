import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHeading from '@/components/common/PageHeading';
import StatusBadge from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import AdminTable from '@/features/admin/components/AdminTable';
import ApproveRejectDialogs from '@/features/admin/components/ApproveRejectDialogs';
import DetailState, { DetailList } from '@/features/admin/components/DetailState';
import {
  ATTEMPT_LABELS,
  PROVIDER_LABELS,
  RECEIVER_MATCH_LABELS,
  providerLabel,
} from '@/features/admin/components/labels';
import { useAdminPayment } from '@/features/admin/hooks/useAdminPayment';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatAmount, formatDateTime, formatSince } from '@/lib/format';
import type { AdminPaymentAttempt, AdminPaymentDetail } from '@/types';

const DASH = '—';

/** The extra cells of one attempt, in the order the detail columns stand. */
function attemptCells(attempt: AdminPaymentAttempt, currency: string): React.JSX.Element[] {
  const duplicate = attempt.confirmedBefore == null ? DASH : attempt.confirmedBefore ? 'Yes' : 'No';
  const receiver = attempt.receiverMatch
    ? (RECEIVER_MATCH_LABELS[attempt.receiverMatch] ?? attempt.receiverMatch)
    : DASH;

  return [
    <td key="amount">
      {attempt.amountFound ? formatAmount(attempt.amountFound, currency) : DASH}
    </td>,
    <td key="receiver">{receiver}</td>,
    <td key="paid" className="whitespace-nowrap">
      {formatDateTime(attempt.paidAt)}
    </td>,
    <td key="ref" className="font-mono text-xs">
      {attempt.providerRef ?? DASH}
    </td>,
    <td key="duplicate">{duplicate}</td>,
  ];
}

/** What a reviewer only needs when the plain view is not enough. */
function detailRows(payment: AdminPaymentDetail): [string, React.ReactNode][] {
  const account = payment.payeeAccount;
  const reviewer = payment.reviewedBy?.name ?? payment.reviewedBy?.email ?? payment.reviewedById;
  // Before a decision this is how long the user has waited; after it, how long the decision took.
  const waited = payment.reviewedAt
    ? {
        label: 'Decided after',
        value: formatSince(payment.createdAt, Date.parse(payment.reviewedAt)),
      }
    : { label: 'Waiting for', value: formatSince(payment.createdAt) };

  return [
    [
      'Expected account',
      account && (
        <span key="account">
          {account.label} ({providerLabel(account.provider)} {account.kind}) ·{' '}
          <span className="font-mono">{account.value}</span> · {account.holderName}
        </span>
      ),
    ],
    ['Reviewed by', reviewer],
    [waited.label, waited.value],
  ];
}

export default function AdminPaymentPage(): React.JSX.Element {
  useDocumentTitle('Admin payment');
  const { paymentId = '' } = useParams();
  const query = useAdminPayment(paymentId);
  // The review screen stays plain until a reviewer asks for the evidence behind it.
  const [showDetails, setShowDetails] = useState(false);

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
                ...(showDetails ? detailRows(payment) : []),
              ]}
            />
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold">Checks</h2>
                <Button
                  variant="outline"
                  size="sm"
                  aria-expanded={showDetails}
                  onClick={() => setShowDetails((shown) => !shown)}
                >
                  {showDetails ? 'Hide details' : 'Show details'}
                </Button>
              </div>
              {payment.attempts.length === 0 ? (
                <p className="text-sm text-muted-foreground">The user did not send a reference.</p>
              ) : (
                <AdminTable
                  caption="Checks"
                  columns={[
                    'Time',
                    'Reference',
                    'Result',
                    ...(showDetails
                      ? [
                          `Amount found (of ${amount})`,
                          'Receiver',
                          'Paid',
                          'Provider ref',
                          'Used before',
                        ]
                      : []),
                  ]}
                >
                  {payment.attempts.map((attempt) => (
                    <tr key={attempt.id}>
                      <td className="whitespace-nowrap">{formatDateTime(attempt.createdAt)}</td>
                      <td className="font-mono text-xs">{attempt.reference}</td>
                      <td>{ATTEMPT_LABELS[attempt.outcome] ?? attempt.outcome}</td>
                      {showDetails && attemptCells(attempt, payment.currency)}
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
