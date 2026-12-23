import { useEffect, useRef } from 'react';
import FormattedText from '@/components/common/FormattedText';
import type { MentorMessage } from '@/types';
import type { UiError } from '@/lib/api/errors';

export interface PendingMentorMessage {
	content: string;
	status: 'sending' | 'failed';
	baseCount: number;
	error: UiError | null;
}

export interface MentorMessageListProps {
	messages: MentorMessage[];
	pending: PendingMentorMessage | null;
	canRetry: boolean;
	onRetry: () => void;
}

interface BubbleProps {
	speaker: 'You' | 'Mentor';
	content: string;
	ariaLabel?: string;
	children?: React.ReactNode;
}

function Bubble({ speaker, content, ariaLabel, children }: BubbleProps): React.JSX.Element {
	const isUser = speaker === 'You';
	return (
		<article
			aria-label={ariaLabel}
			className={`flex min-w-0 flex-col gap-1 ${isUser ? 'max-w-[85%] items-end self-end' : 'max-w-full items-start self-start'}`}
		>
			<p className="px-1 text-xs font-medium text-muted-foreground">{speaker}</p>
			{isUser ? (
				<p className="rounded-xl rounded-br-sm bg-primary px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap text-primary-foreground">
					{content}
				</p>
			) : (
				<FormattedText text={content} className="rounded-xl bg-muted px-4 py-3" />
			)}
			{children}
		</article>
	);
}

export default function MentorMessageList({
	messages,
	pending,
	canRetry,
	onRetry,
}: MentorMessageListProps): React.JSX.Element {
	const logRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const log = logRef.current;
		if (!log || typeof log.scrollTo !== 'function') return;

		const prefersReducedMotion =
			typeof window.matchMedia === 'function' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		// Only the list scrolls. `scrollIntoView` also moved the whole page down on a phone.
		log.scrollTo({ top: log.scrollHeight, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
	}, [messages.length, pending]);

	return (
		<div
			ref={logRef}
			role="log"
			aria-live="polite"
			className="scrollbar-thin flex min-h-48 flex-1 flex-col gap-4 overflow-y-auto pr-1"
		>
			{messages.map((message) => (
				<Bubble
					key={message.id}
					speaker={message.role === 'user' ? 'You' : 'Mentor'}
					content={message.content}
				/>
			))}

			{pending && (
				<Bubble speaker="You" content={pending.content} ariaLabel="Pending message">
					{pending.status === 'sending' ? (
						<p role="status" className="px-1 text-xs text-muted-foreground">
							Mentor is thinking…
						</p>
					) : (
						<div className="flex flex-wrap items-center justify-end gap-2 px-1 text-xs text-destructive">
							<span>Not sent</span>
							{pending.error && <span>{pending.error.message}</span>}
							{canRetry && (
								<button type="button" onClick={onRetry} className="font-medium text-primary underline">
									Retry
								</button>
							)}
						</div>
					)}
				</Bubble>
			)}
		</div>
	);
}
