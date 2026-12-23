import { useId, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/useToast';
import { friendlyMessage } from '@/lib/api/friendly-error';
import { feedbackSchema } from '@/schemas/feedback.schemas';
import { useSendFeedback } from '../hooks/useSendFeedback';

const PAGE_MAX_LENGTH = 120;

/** Mount it when it opens, so every opening starts with an empty form. */
export default function FeedbackDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const fieldId = useId();
  const { pathname } = useLocation();
  const { toast } = useToast();
  const send = useSendFeedback();
  const [message, setMessage] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const handleSend = () => {
    if (send.isPending) return;
    const parsed = feedbackSchema.safeParse({ message, page: pathname.slice(0, PAGE_MAX_LENGTH) });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Check your message');
      return;
    }
    setFieldError(null);
    send.mutate(parsed.data, {
      onSuccess: () => {
        toast.success('Thank you! We read every message.');
        onClose();
      },
    });
  };

  const errorMessage = !send.error
    ? null
    : send.error.status === 429
      ? 'You sent a lot of messages. Please try again in one hour.'
      : friendlyMessage(send.error, 'We could not send your message. Please try again.');

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Send feedback"
      description="What is good, what is missing, what does not work? We also save the page that you are on."
      confirmLabel="Send"
      cancelLabel="Cancel"
      isPending={send.isPending}
      errorMessage={errorMessage}
      onConfirm={handleSend}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={fieldId}>Your message</Label>
        <textarea
          id={fieldId}
          rows={5}
          value={message}
          readOnly={send.isPending}
          onChange={(event) => setMessage(event.target.value)}
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? `${fieldId}-error` : undefined}
          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        {fieldError && (
          <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive">
            {fieldError}
          </p>
        )}
      </div>
    </ConfirmDialog>
  );
}
