import { useId } from 'react';
import { EXPLAINERS } from '@/content/explainers';
import { WORKFLOW_PRIMER } from '@/content/onboarding';
import ExplainerLines from '@/features/explainers/components/ExplainerLines';

/**
 * The plain-language branch / pull request / CI / review primer a first-time learner reads before
 * their first ticket (FR-100).
 */
export default function WorkflowPrimer(): React.JSX.Element {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="w-full text-left">
      <h3 id={titleId} className="text-sm font-semibold">
        {WORKFLOW_PRIMER.title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{WORKFLOW_PRIMER.intro}</p>
      <ol className="mt-4 grid gap-3 sm:grid-cols-2">
        {WORKFLOW_PRIMER.topics.map((topic, index) => (
          <li key={topic} className="rounded-xl border border-border bg-card p-4">
            <p className="mb-2 flex items-baseline gap-2 text-sm font-semibold">
              <span className="text-xs font-medium text-muted-foreground">{index + 1}</span>
              {EXPLAINERS[topic].term}
            </p>
            <ExplainerLines explainer={EXPLAINERS[topic]} />
          </li>
        ))}
      </ol>
    </section>
  );
}
