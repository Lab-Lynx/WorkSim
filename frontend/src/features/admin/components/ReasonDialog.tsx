import { useId, useState } from 'react';
import type { UseMutationResult } from '@tanstack/react-query';
import type { z } from 'zod';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import type { ApiError } from '@/lib/api/errors';
import { friendlyMessage } from '@/lib/api/friendly-error';

export interface ReasonDialogProps<TInput> {
  /** The text of the button that opens the dialog, and of the button that confirms. */
  action: string;
  title: string;
  description: string;
  fieldLabel: string;
  schema: z.ZodType<TInput>;
  toInput: (text: string) => unknown;
  mutation: UseMutationResult<void, ApiError, TInput>;
  destructive?: boolean;
}

/** A button that asks for confirmation and a text before it does something (Doc 16 §16.8). */
export default function ReasonDialog<TInput>({
  action,
  title,
  description,
  fieldLabel,
  schema,
  toInput,
  mutation,
  destructive = false,
}: ReasonDialogProps<TInput>): React.JSX.Element {
  const fieldId = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    setText('');
    setFieldError(null);
    mutation.reset();
  };

  const handleConfirm = () => {
    if (mutation.isPending) return;
    const parsed = schema.safeParse(toInput(text));
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Check the text');
      return;
    }
    setFieldError(null);
    // The dialog stays open until the server answers, and stays open after an error.
    mutation.mutate(parsed.data, { onSuccess: () => setOpen(false) });
  };

  return (
    <>
      <Button
        type="button"
        variant={destructive ? 'destructive' : 'default'}
        onClick={() => handleOpenChange(true)}
      >
        {action}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={handleOpenChange}
        title={title}
        description={description}
        confirmLabel={action}
        cancelLabel="Cancel"
        destructive={destructive}
        isPending={mutation.isPending}
        errorMessage={
          mutation.error
            ? friendlyMessage(mutation.error, 'This did not work. Please try again.')
            : null
        }
        onConfirm={handleConfirm}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor={fieldId}>{fieldLabel}</Label>
          <textarea
            id={fieldId}
            rows={3}
            value={text}
            readOnly={mutation.isPending}
            onChange={(event) => setText(event.target.value)}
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
    </>
  );
}
