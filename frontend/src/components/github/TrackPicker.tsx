import { useId } from 'react';
import { TRACKS } from '@/lib/tracks';
import type { StarterTemplate } from '@/types';

export interface TrackPickerProps {
  /** The tracks the user has a repository for. With fewer than two there is nothing to choose. */
  tracks: StarterTemplate[];
  value: StarterTemplate | undefined;
  onChange: (track: StarterTemplate) => void;
  disabled?: boolean;
}

/** The track for the next ticket. */
export default function TrackPicker({
  tracks,
  value,
  onChange,
  disabled = false,
}: TrackPickerProps): React.JSX.Element | null {
  const id = useId();
  if (tracks.length < 2) return null;

  return (
    <fieldset
      disabled={disabled}
      aria-describedby={`${id}-hint`}
      className="flex min-w-0 flex-col items-center gap-2"
    >
      <legend className="mx-auto mb-2 text-sm font-medium">Track for this ticket</legend>
      <div className="flex flex-wrap justify-center gap-2">
        {TRACKS.filter((track) => tracks.includes(track.id)).map((track) => (
          <label
            key={track.id}
            className="cursor-pointer rounded-full border border-input bg-card px-4 py-1.5 text-sm transition-colors hover:bg-accent has-checked:border-foreground has-checked:ring-1 has-checked:ring-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:opacity-50"
          >
            <input
              type="radio"
              name={id}
              value={track.id}
              checked={value === track.id}
              onChange={() => onChange(track.id)}
              className="sr-only"
            />
            {track.label}
          </label>
        ))}
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        Without a choice, you stay on the track of your last ticket.
      </p>
    </fieldset>
  );
}
