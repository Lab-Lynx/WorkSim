import { CircleHelp } from 'lucide-react';
import { Popover } from 'radix-ui';
import { EXPLAINERS, type ExplainerTopic } from '@/content/explainers';
import ExplainerLines from './ExplainerLines';

/** A small "?" button next to a word. Enter or Space opens it, Escape closes it (FR-100). */
export default function ExplainerPopover({
  topic,
}: {
  topic: ExplainerTopic;
}): React.JSX.Element {
  const explainer = EXPLAINERS[topic];

  return (
    <Popover.Root>
      <Popover.Trigger
        type="button"
        aria-label={`What is this: ${explainer.term}`}
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full align-middle text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CircleHelp className="size-4" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={explainer.term}
          sideOffset={6}
          collisionPadding={16}
          className="z-50 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg outline-none"
        >
          <p className="mb-2 text-sm font-semibold">{explainer.term}</p>
          <ExplainerLines explainer={explainer} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
