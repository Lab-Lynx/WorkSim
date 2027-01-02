import { useState } from 'react';
import { SendHorizontal } from 'lucide-react';
import SubmitButton from '@/components/common/SubmitButton';

export interface MentorComposerProps {
	disabledReason: string | null;
	isSending: boolean;
	maxChars: number | null;
	onSend: (content: string) => void;
}

export default function MentorComposer({
	disabledReason,
	isSending,
	maxChars,
	onSend,
}: MentorComposerProps): React.JSX.Element {
	const [value, setValue] = useState('');
	const trimmedValue = value.trim();
	const isOverLimit = maxChars !== null && value.length > maxChars;
	const disabled = Boolean(disabledReason) || !trimmedValue || isOverLimit;

	const handleSend = () => {
		if (disabled || isSending) return;
		onSend(trimmedValue);
		setValue('');
	};

	return (
		<div className="shrink-0 space-y-2 border-t border-border/60 pt-4">
			<label htmlFor="mentor-message" className="sr-only">
				Message to the mentor
			</label>
			<div className="rounded-xl border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
				<textarea
					id="mentor-message"
					value={value}
					onChange={(event) => setValue(event.target.value)}
					disabled={Boolean(disabledReason) || isSending}
					aria-describedby={disabledReason ? 'mentor-composer-reason' : undefined}
					placeholder="Ask for a hint or describe where you are stuck."
					rows={3}
					className="w-full resize-none bg-transparent px-3.5 pt-2.5 pb-1 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
				/>
				<div className="flex items-center justify-between gap-3 px-2.5 pb-2.5">
					{maxChars !== null ? (
						<p
							className={`pl-1 text-xs ${isOverLimit ? 'text-destructive' : 'text-muted-foreground'}`}
							aria-live="polite"
						>
							{value.length} / {maxChars}
						</p>
					) : (
						<span />
					)}
					<SubmitButton
						type="button"
						isPending={isSending}
						pendingLabel="Sending…"
						disabled={disabled}
						onClick={handleSend}
					>
						<SendHorizontal data-icon="inline-start" aria-hidden="true" />
						Send
					</SubmitButton>
				</div>
			</div>
			{disabledReason && (
				<p id="mentor-composer-reason" className="text-sm text-muted-foreground">
					{disabledReason}
				</p>
			)}
		</div>
	);
}
