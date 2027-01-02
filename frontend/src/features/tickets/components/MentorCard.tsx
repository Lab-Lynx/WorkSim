import MentorPanel, { type MentorPanelProps } from '@/features/tickets/components/MentorPanel';
import { cn } from '@/lib/utils';

export default function MentorCard({
  ticketId,
  mentor,
  className,
}: MentorPanelProps & { className?: string }): React.JSX.Element {
  return (
    <div
      className={cn(
        'flex h-[600px] max-h-[calc(100svh-12rem)] min-h-[28rem] min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/60 px-5 py-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-medium">Mentor</h2>
          <span className="text-xs text-muted-foreground">Ask for direction, not the answer</span>
        </div>
        {mentor === 'enabled' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-xs font-medium">
            <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
            Online
          </span>
        )}
      </div>
      <div className="min-h-0 flex-1 p-5">
        <MentorPanel ticketId={ticketId} mentor={mentor} />
      </div>
    </div>
  );
}
