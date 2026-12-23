import { ArrowRight } from 'lucide-react';
import { WORK_FLOW } from '@/content/how-it-works';

/** From the ticket to the merge. Each box goes to its explanation on the same page. */
export default function WorkFlow(): React.JSX.Element {
  return (
    <ol
      aria-label="The way of a change"
      className="flex flex-wrap items-center justify-center gap-x-2 gap-y-3"
    >
      {WORK_FLOW.map(({ label, topic }, index) => (
        <li key={label} className="flex items-center gap-2">
          {index > 0 && (
            <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          )}
          <a
            href={`#${topic}`}
            className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-secondary"
          >
            {label}
          </a>
        </li>
      ))}
    </ol>
  );
}
