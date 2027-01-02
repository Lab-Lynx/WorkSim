import { EXPLAINER_TOPICS, EXPLAINERS } from '@/content/explainers';
import ExplainerLines from '@/features/explainers/components/ExplainerLines';
import WorkFlow from './WorkFlow';

/**
 * The plain-language glossary on the How it works page (PG-15, FR-100 / TC-151):
 * the flow of a change, then every term EX-01..EX-08 as an anchored card so the
 * flow boxes and the ticket-page popovers link to the same text on the same page.
 */
export default function ExplainerGlossary(): React.JSX.Element {
  return (
    <section
      aria-labelledby="key-terms"
      className="mx-auto max-w-5xl px-6 pb-24 sm:pb-32"
    >
      <h2 id="key-terms" className="text-center text-2xl font-semibold sm:text-3xl">
        The words you will see
      </h2>
      <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
        Every ticket moves through the same steps a real team uses. Here is each one in
        plain language.
      </p>

      <div className="mt-10">
        <WorkFlow />
      </div>

      <ol className="mt-10 grid gap-4 sm:grid-cols-2">
        {EXPLAINER_TOPICS.map((topic, index) => (
          <li
            key={topic}
            id={topic}
            className="scroll-mt-24 rounded-2xl border border-border bg-card p-5"
          >
            <h3 className="mb-2 flex items-baseline gap-2 text-base font-semibold">
              <span className="text-xs font-medium text-muted-foreground" aria-hidden="true">
                {index + 1}
              </span>
              {EXPLAINERS[topic].term}
            </h3>
            <ExplainerLines explainer={EXPLAINERS[topic]} />
          </li>
        ))}
      </ol>
    </section>
  );
}
