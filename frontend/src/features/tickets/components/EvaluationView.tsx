import FormattedText from '@/components/common/FormattedText';
import CommunicationPanel from '@/features/tickets/components/CommunicationPanel';
import { ScoreBreakdown } from '@/features/tickets/components/ScoreBreakdown';
import type { Evaluation, SubmissionAttempt } from '@/types';

export interface EvaluationViewProps {
  evaluation: Evaluation;
  attempt: SubmissionAttempt;
}

export function EvaluationView({ evaluation, attempt }: EvaluationViewProps): React.JSX.Element {
  return (
    <section aria-label={`Attempt ${attempt} evaluation`} className="flex flex-col gap-5">
      {attempt === 1 ? (
        <p className="text-sm font-medium text-muted-foreground">Not scored</p>
      ) : evaluation.scores ? (
        <ScoreBreakdown scores={evaluation.scores} />
      ) : (
        <p className="text-sm text-muted-foreground">Score unavailable</p>
      )}
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Evaluator feedback</h3>
        <FormattedText text={evaluation.feedback} className="text-muted-foreground" />
      </div>
      {evaluation.communication && <CommunicationPanel communication={evaluation.communication} />}
    </section>
  );
}

export default EvaluationView;
