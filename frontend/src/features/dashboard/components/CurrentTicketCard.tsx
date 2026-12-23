import { Link } from 'react-router-dom';
import ErrorState from '@/components/common/ErrorState';
import StatusBadge from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import GetTicketAction, { GetTicketError } from './GetTicketAction';
import type { UiError } from '@/lib/api/errors';
import type { StarterTemplate, Ticket } from '@/types';

export interface CurrentTicketCardProps {
  query: {
    status: 'pending' | 'error' | 'success';
    ticket: Ticket | null | undefined;
    error: UiError | null;
    refetch: () => void;
  };
  canGetTicket: boolean;
  tracks: StarterTemplate[];
  getBlockedReason: string | null;
  isGetting: boolean;
  getError: UiError | null;
  getErrorLink: { to: string; label: string } | null;
  onGetTicket: (track?: StarterTemplate) => void;
}

export default function CurrentTicketCard({
  query,
  canGetTicket,
  tracks,
  getBlockedReason,
  isGetting,
  getError,
  getErrorLink,
  onGetTicket,
}: CurrentTicketCardProps): React.JSX.Element {
  if (query.status === 'pending') {
    return (
      <div role="status" aria-label="Loading current ticket" className="space-y-3 py-6">
        <div className="h-4 w-32 animate-pulse bg-muted" />
        <div className="h-6 w-3/4 animate-pulse bg-muted" />
        <div className="h-4 w-1/2 animate-pulse bg-muted" />
      </div>
    );
  }

  if (query.status === 'error') {
    return (
      <ErrorState
        message={query.error?.message || 'Failed to load the current ticket.'}
        onRetry={() => query.refetch()}
      />
    );
  }

  const ticket = query.ticket;

  return (
    <section aria-label="Current ticket" className="flex flex-1 flex-col gap-4">
      {ticket ? (
        <>
          <div className="flex items-start justify-between gap-4">
            <h3 className="text-sm font-medium text-foreground">{ticket.title}</h3>
            <StatusBadge domain="ticket_status" status={ticket.status} />
          </div>
          {ticket.scenario && (
            <p className="line-clamp-5 text-[13px] leading-relaxed text-pretty text-muted-foreground">
              {ticket.scenario}
            </p>
          )}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
            <dl className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
              <div className="flex gap-1.5">
                <dt>Category</dt>
                <dd className="font-medium text-foreground">{ticket.category}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt>Difficulty</dt>
                <dd className="font-medium text-foreground">{ticket.difficulty}</dd>
              </div>
            </dl>
            <Button asChild>
              <Link to={`/tickets/${ticket.id}`}>Go to ticket</Link>
            </Button>
          </div>
          <GetTicketError error={getError} errorLink={getErrorLink} />
        </>
      ) : canGetTicket ? (
        <div className="flex flex-1 items-center justify-center py-6">
          <GetTicketAction
            label="Get your next ticket"
            tracks={tracks}
            isGetting={isGetting}
            error={getError}
            errorLink={getErrorLink}
            onGetTicket={onGetTicket}
          />
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{getBlockedReason}</p>
          <GetTicketError error={getError} errorLink={getErrorLink} />
        </>
      )}
    </section>
  );
}
