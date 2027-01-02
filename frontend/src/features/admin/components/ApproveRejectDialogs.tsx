import ErrorState from '@/components/common/ErrorState';
import { Button } from '@/components/ui/button';
import { friendlyMessage } from '@/lib/api/friendly-error';
import { approveNoteSchema, reasonSchema } from '@/schemas/admin.schemas';
import { useToastStore } from '@/store/toast.store';
import { useApprovePayment } from '../hooks/useApprovePayment';
import { useRejectPayment } from '../hooks/useRejectPayment';
import { useReverifyPayment } from '../hooks/useReverifyPayment';
import { ATTEMPT_LABELS } from './labels';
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
  const reverify = useReverifyPayment(paymentId);
  const pushToast = useToastStore((state) => state.push);

  const onReverify = (): void => {
    reverify.mutate(undefined, {
      onSuccess: (data) => {
        if (data.state === 'verified') {
          pushToast('success', 'Verify.ET confirmed the payment. The pass has started.');
        } else {
          const label = ATTEMPT_LABELS[data.outcome] ?? data.outcome;
          pushToast('error', `Verify.ET did not confirm it: ${label}. Left in review.`);
        }
      },
      onError: (error) =>
        pushToast('error', friendlyMessage(error, 'Could not re-check this payment right now.')),
    });
  };

  if (!canDecide) {
    // Another admin was faster. The page has the new state, and the dialog with the error is gone.
    const error = approve.error ?? reject.error;
    return (
      <>{error && <ErrorState message={friendlyMessage(error, 'This payment is decided.')} />}</>
    );
  }
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        type="button"
        variant="outline"
        onClick={onReverify}
        disabled={reverify.isPending}
      >
        {reverify.isPending ? 'Re-checking\u2026' : 'Retry verification'}
      </Button>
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
