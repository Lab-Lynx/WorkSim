import { useState } from 'react';
import { Link } from 'react-router-dom';
import SubmitButton from '@/components/common/SubmitButton';
import TrackPicker from '@/components/github/TrackPicker';
import type { UiError } from '@/lib/api/errors';
import type { StarterTemplate } from '@/types';

export interface GetTicketActionProps {
  label: string;
  /** The tracks with a repository. The user can choose when there are two or more. */
  tracks: StarterTemplate[];
  isGetting: boolean;
  error: UiError | null;
  errorLink: { to: string; label: string } | null;
  onGetTicket: (track?: StarterTemplate) => void;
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
  tracks,
  isGetting,
  error,
  errorLink,
  onGetTicket,
}: GetTicketActionProps): React.JSX.Element {
  const [track, setTrack] = useState<StarterTemplate>();

  return (
    <div className="flex flex-col items-center gap-4">
      <TrackPicker tracks={tracks} value={track} onChange={setTrack} disabled={isGetting} />
      <SubmitButton
        type="button"
        isPending={isGetting}
        pendingLabel="Getting your ticket…"
        onClick={() => onGetTicket(track)}
      >
        {label}
      </SubmitButton>
      <GetTicketError error={error} errorLink={errorLink} />
    </div>
  );
}
