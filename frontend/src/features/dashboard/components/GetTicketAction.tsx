import { Link } from 'react-router-dom';
import SubmitButton from '@/components/common/SubmitButton';
import type { UiError } from '@/lib/api/errors';

export interface GetTicketActionProps {
  label: string;
  isGetting: boolean;
  error: UiError | null;
  errorLink: { to: string; label: string } | null;
  onGetTicket: () => void;
}

export function GetTicketError({
  error,
  errorLink,
}: Pick<GetTicketActionProps, 'error' | 'errorLink'>): React.JSX.Element | null {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
    >
      <span>{error.message}</span>
      {errorLink && (
        <Link to={errorLink.to} className="ml-2 font-medium underline">
          {errorLink.label}
        </Link>
      )}
    </div>
  );
}

export default function GetTicketAction({
  label,
  isGetting,
  error,
  errorLink,
  onGetTicket,
}: GetTicketActionProps): React.JSX.Element {
  return (
    <div className="flex flex-col items-center gap-4">
      <SubmitButton
        type="button"
        isPending={isGetting}
        pendingLabel="Getting your ticket…"
        onClick={onGetTicket}
      >
        {label}
      </SubmitButton>
      <GetTicketError error={error} errorLink={errorLink} />
    </div>
  );
}
