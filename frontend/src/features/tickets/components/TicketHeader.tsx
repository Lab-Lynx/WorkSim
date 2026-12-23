import { Code, GitBranch } from 'lucide-react';
import type { Ticket } from '@/types';
import type { TicketPhaseInfo } from '@/lib/ticket-phase';
import StatusBadge from '@/components/common/StatusBadge';
import ExplainerPopover from '@/features/explainers/components/ExplainerPopover';
import PageHeading from '@/components/common/PageHeading';

export interface TicketHeaderProps {
  ticket: Ticket;
  phase: TicketPhaseInfo;
}

export default function TicketHeader({ ticket, phase }: TicketHeaderProps): React.JSX.Element {
  return (
    <header className="flex min-w-0 max-w-xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          Ticket <ExplainerPopover topic="ticket" />
          <span className="font-mono">{ticket.id.slice(0, 8)}</span>
        </span>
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
          <span className="flex min-w-0 items-center gap-1.5">
            <Code className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 font-mono break-all">{ticket.repo.fullName}</span>
          </span>
        )}
        {ticket.branchName && (
          <span className="flex min-w-0 items-center gap-1.5">
            <GitBranch className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 font-mono break-all">{ticket.branchName}</span>
          </span>
        )}
      </div>
    </header>
  );
}
