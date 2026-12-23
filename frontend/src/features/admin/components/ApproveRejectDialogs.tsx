import ErrorState from '@/components/common/ErrorState';
import { friendlyMessage } from '@/lib/api/friendly-error';
import { approveNoteSchema, reasonSchema } from '@/schemas/admin.schemas';
import { useApprovePayment } from '../hooks/useApprovePayment';
import { useRejectPayment } from '../hooks/useRejectPayment';
import ReasonDialog from './ReasonDialog';

export default function ApproveRejectDialogs({
  paymentId,
  canDecide,
  summary,
}: {
  paymentId: string;
  /** False after a decision. The part stays, so its last message can still be read. */
  canDecide: boolean;
  /** Who and how much, for example "450 ETB from Abeba". */
  summary: string;
}): React.JSX.Element {
  const approve = useApprovePayment(paymentId);
  const reject = useRejectPayment(paymentId);

  if (!canDecide) {
    // Another admin was faster. The page has the new state, and the dialog with the error is gone.
    const error = approve.error ?? reject.error;
    return (
      <>{error && <ErrorState message={friendlyMessage(error, 'This payment is decided.')} />}</>
    );
  }
  return (
    <div className="flex flex-wrap gap-3">
      <ReasonDialog
        action="Approve"
        title="Approve this payment?"
        description={`${summary}. Check first that the money arrived. The pass starts now and the user gets an email.`}
        fieldLabel="Note (optional)"
        schema={approveNoteSchema}
        toInput={(note) => ({ note })}
        mutation={approve}
      />
      <ReasonDialog
        action="Reject"
        title="Reject this payment?"
        description={`${summary}. The user gets an email with your reason.`}
        fieldLabel="Reason"
        schema={reasonSchema}
        toInput={(reason) => ({ reason })}
        mutation={reject}
        destructive
      />
    </div>
  );
}
