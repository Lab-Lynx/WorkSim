import { Code, GitBranch } from 'lucide-react';
import type { Ticket } from '@/types';
import type { TicketPhaseInfo } from '@/lib/ticket-phase';
import StatusBadge from '@/components/common/StatusBadge';
import PageHeading from '@/components/common/PageHeading';

export interface TicketHeaderProps {
  ticket: Ticket;
  phase: TicketPhaseInfo;
}

export default function TicketHeader({ ticket, phase }: TicketHeaderProps): React.JSX.Element {
  return (
    <header className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="font-mono">{ticket.id.slice(0, 8)}</span>
        <span>·</span>
        <span>{ticket.category}</span>
        <span>·</span>
        <span>{ticket.difficulty}</span>
        <StatusBadge domain="ticket_phase" phase={phase.key} />
      </div>
      <PageHeading>
        {ticket.title}
      </PageHeading>
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        {ticket.repo?.fullName && (
          <span className="flex items-center gap-1.5">
            <Code className="size-3.5" />
            <span className="font-mono">{ticket.repo.fullName}</span>
          </span>
        )}
        {ticket.branchName && (
          <span className="flex items-center gap-1">
            <GitBranch className="size-3.5" />
            {ticket.branchName}
          </span>
        )}
      </div>
    </header>
  );
}
