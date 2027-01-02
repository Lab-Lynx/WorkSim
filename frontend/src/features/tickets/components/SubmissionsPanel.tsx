import type { Submission } from '@/types';
import EmptyState from '@/components/common/EmptyState';
import SubmissionCard from '@/features/tickets/components/SubmissionCard';

export interface SubmissionsPanelProps {
	ticketId: string;
	submissions: Submission[];
	onSettled: () => void;
}

export function SubmissionsPanel({ ticketId, submissions, onSettled }: SubmissionsPanelProps) {
	if (submissions.length === 0) {
		return (
			<EmptyState
				title="No submissions yet."
				description="Push your work to your ticket branch, then submit."
			/>
		);
	}

	const orderedSubmissions = [...submissions].sort((first, second) => first.attempt - second.attempt);

	return (
		<section aria-label="Submissions" className="space-y-6">
			{orderedSubmissions.map((submission) => (
				<SubmissionCard
					key={submission.id}
					ticketId={ticketId}
					submission={submission}
					onSettled={onSettled}
				/>
			))}
		</section>
	);
}

export default SubmissionsPanel;
