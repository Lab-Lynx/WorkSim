import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import FormRootError from '@/components/common/FormRootError';
import SubmitButton from '@/components/common/SubmitButton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  referenceSchema,
  type ReferenceFormValues,
  type ReferenceInput,
} from '@/schemas/payment.schemas';

export interface ReferenceFormProps {
  isPending: boolean;
  /** `field` errors stand under the input, `banner` errors above the form. */
  error: { message: string; target: 'field' | 'banner' } | null;
  onSubmit: (reference: string) => void;
}

export default function ReferenceForm({
  isPending,
  error,
  onSubmit,
}: ReferenceFormProps): React.JSX.Element {
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<ReferenceFormValues, unknown, ReferenceInput>({
    resolver: zodResolver(referenceSchema),
    defaultValues: { reference: '' },
  });
  const fieldError =
    errors.reference?.message ?? (error?.target === 'field' ? error.message : undefined);

  useEffect(() => {
    if (error?.target === 'field') setFocus('reference');
  }, [error, setFocus]);

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={handleSubmit(({ reference }) => {
        if (!isPending) onSubmit(reference);
      })}
    >
      <FormRootError message={error?.target === 'banner' ? error.message : null} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="payment-reference">Transaction reference</Label>
        <Input
          id="payment-reference"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          readOnly={isPending}
          className="font-mono"
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? 'payment-reference-error' : 'payment-reference-hint'}
          {...register('reference')}
        />
        {fieldError ? (
          <p id="payment-reference-error" role="alert" className="text-sm text-destructive">
            {fieldError}
          </p>
        ) : (
          <p id="payment-reference-hint" className="text-xs text-muted-foreground">
            You find it on the receipt or in the SMS. Big and small letters matter.
          </p>
        )}
      </div>
      <SubmitButton isPending={isPending} pendingLabel="Checking…" className="self-start">
        Verify payment
      </SubmitButton>
    </form>
  );
}
