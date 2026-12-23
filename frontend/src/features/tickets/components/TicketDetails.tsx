import { useId, type ReactNode } from 'react';
import { Check, File } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import ExplainerPopover from '@/features/explainers/components/ExplainerPopover';
import type { ExplainerTopic } from '@/content/explainers';
import type { Ticket } from '@/types';

export interface TicketDetailsProps {
  ticket: Ticket;
}

const sectionTitle = 'text-xs font-semibold tracking-wide uppercase';

function ListSection({
  title,
  topic,
  items,
  children,
}: {
  title: string;
  topic?: ExplainerTopic;
  items: string[] | undefined;
  children: (item: string) => ReactNode;
}): React.JSX.Element | null {
  const headingId = useId();
  if (!items || items.length === 0) return null;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2.5">
      <div className="flex items-center gap-1">
        <h2 id={headingId} className={sectionTitle}>
          {title}
        </h2>
        {topic && <ExplainerPopover topic={topic} />}
      </div>
      <ul className="flex flex-col gap-2">
        {items.map((item, index) => (
          <li key={`${index}-${item}`}>{children(item)}</li>
        ))}
      </ul>
    </section>
  );
}

export default function TicketDetails({ ticket }: TicketDetailsProps): React.JSX.Element {
  const concepts = ticket.concepts ?? [];

  return (
    <section aria-label="Ticket details" className="flex flex-col gap-6">
      <section aria-labelledby="ticket-scenario-heading" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="ticket-scenario-heading" className="text-sm font-semibold">
            Scenario
          </h2>
          {ticket.tier != null && <Badge variant="outline">Level {ticket.tier}</Badge>}
        </div>
        <p className="max-w-prose text-sm leading-relaxed text-pretty whitespace-pre-wrap text-muted-foreground">
          {ticket.scenario}
        </p>
      </section>

      {(concepts.length > 0 || ticket.whyItMatters) && (
        <section
          aria-label="What you practice"
          className="flex flex-col gap-2 rounded-xl bg-brand-soft p-4 text-sm"
        >
          {concepts.length > 0 && (
            <p>
              <span className="font-semibold">You practice:</span> {concepts.join(', ')}
            </p>
          )}
          {ticket.whyItMatters && (
            <p>
              <span className="font-semibold">Why it matters:</span> {ticket.whyItMatters}
            </p>
          )}
        </section>
      )}

      <ListSection title="Touched files" items={ticket.touchedFiles}>
        {(file) => (
          <span className="flex items-start gap-2">
            <File className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0 font-mono text-xs leading-relaxed break-all">{file}</span>
          </span>
        )}
      </ListSection>

      <ListSection title="Acceptance criteria" items={ticket.acceptanceCriteria}>
        {(criterion) => (
          <span className="flex items-start gap-2.5 text-sm">
            <Check className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="leading-relaxed text-pretty">{criterion}</span>
          </span>
        )}
      </ListSection>

      <ListSection title="Test checklist" topic="tests" items={ticket.testChecklist}>
        {(item) => (
          <span className="block rounded-lg bg-muted px-3.5 py-2.5 font-mono text-xs leading-relaxed">
            {item}
          </span>
        )}
      </ListSection>
    </section>
  );
}
