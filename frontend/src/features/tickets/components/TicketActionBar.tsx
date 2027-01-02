import { Link } from 'react-router-dom';
import SubmitButton from '@/components/common/SubmitButton';
import type { UiError } from '@/lib/api/errors';
import type { TicketPhaseInfo, TicketPrimaryAction } from '@/lib/ticket-phase';

export interface TicketActionBarProps {
	phase: TicketPhaseInfo;
	hasAccess?: boolean;
	pendingAction: TicketPrimaryAction | null;
	error: UiError | null;
	onAction: (action: TicketPrimaryAction) => void;
}

const actionCopy: Record<TicketPrimaryAction, { label: string; pending: string }> = {
	start: { label: 'Start working', pending: 'Starting…' },
	submit: { label: 'Submit for feedback', pending: 'Submitting…' },
	resubmit: { label: 'Resubmit for final score', pending: 'Submitting…' },
	retry: { label: 'Retry review', pending: 'Retrying…' },
	get_next: { label: 'Get next ticket', pending: 'Getting your ticket…' },
};

const phaseCopy: Record<TicketPhaseInfo['key'], string> = {
	ready_to_start: 'Start this ticket when you are ready to work.',
	in_progress: 'Make the requested changes, then submit your work for feedback.',
	first_review_processing: 'Your first review is in progress.',
	feedback_ready: 'Review the feedback and revise your work for a final score.',
	first_review_failed: 'The first review failed. Retry it when you are ready.',
	final_review_processing: 'Your final review is in progress.',
	final_review_failed: 'The final review failed. Retry it when you are ready.',
	final_review_finalizing: 'Your final review is complete. Finalizing this ticket.',
	done: 'This ticket is complete.',
	abandoned: 'This ticket was abandoned.',
};

export default function TicketActionBar({
	phase,
	pendingAction,
	error,
	onAction,
}: TicketActionBarProps): React.JSX.Element {
	const action = phase.primaryAction;
	const copy = action ? actionCopy[action] : null;
	const isPending = action !== null && pendingAction === action;

	return (
		<section aria-label="Ticket action" className="w-full space-y-3">
			<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
				<div className="min-w-0 space-y-1">
					{phase.isProcessing ? (
						<p role="status" className="text-sm text-muted-foreground">{phaseCopy[phase.key]}</p>
					) : (
						<p className="text-sm font-medium text-foreground">{phaseCopy[phase.key]}</p>
					)}
					{action === 'submit' && (
						<p className="text-xs leading-relaxed text-muted-foreground">
							This first submission is feedback only. You can revise and resubmit once for your final score.
						</p>
					)}
				</div>

				{action && copy && (
					<SubmitButton
						type="button"
						className="ml-auto"
						isPending={isPending}
						pendingLabel={copy.pending}
						disabled={pendingAction !== null && !isPending}
						onClick={() => onAction(action)}
					>
						{copy.label}
					</SubmitButton>
				)}
			</div>

			{error && (
				<div role="alert" className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
					<span>{error.message}</span>
					{error.action === 'go_billing' && (
						<Link to="/billing" className="ml-2 font-medium underline">Go to billing</Link>
					)}
					{error.action === 'reconnect_github' && (
						<Link to="/github" className="ml-2 font-medium underline">Reconnect GitHub</Link>
					)}
				</div>
			)}
		</section>
	);
}
