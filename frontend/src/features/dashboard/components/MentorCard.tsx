import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export default function MentorCard({ ticketId }: { ticketId: string | null }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-border bg-background p-5">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">AI mentor</p>
      <h2 className="font-heading text-lg leading-snug font-semibold">
        A little guidance, when you need it
      </h2>
      <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
        {ticketId
          ? 'Talk through the requirements, plan your approach, or work through a blocker.'
          : 'Your mentor helps you with a ticket. Get a ticket first, then ask your questions there.'}
      </p>
      {ticketId && (
        <Button variant="ghost" className="mt-auto self-end" asChild>
          <Link to={`/tickets/${ticketId}?tab=mentor`}>Ask mentor</Link>
        </Button>
      )}
    </section>
  );
}
