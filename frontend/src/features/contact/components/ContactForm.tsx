import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import FormRootError from '@/components/common/FormRootError';
import SubmitButton from '@/components/common/SubmitButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SUPPORT_EMAIL } from '@/config/app.config';
import { applyServerErrorToForm } from '@/lib/api/errors';
import { friendlyMessage } from '@/lib/api/friendly-error';
import { cn } from '@/lib/utils';
import {
  CONTACT_TOPICS,
  contactSchema,
  isContactTopic,
  type ContactFormValues,
  type ContactInput,
} from '@/schemas/contact.schemas';
import { useSendContact } from '../hooks/useSendContact';

const NOT_SENT = `We could not send your message. Try again, or write to ${SUPPORT_EMAIL}.`;
const BOX =
  'w-full rounded-lg border border-input bg-muted/50 px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function Sent({ onAgain }: { onAgain: () => void }) {
  return (
    <div role="status" className="flex min-h-96 flex-col items-center justify-center text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-brand-soft text-brand">
        <Check className="size-6" aria-hidden />
      </span>
      <h2 className="mt-5 text-xl font-semibold">Message sent</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Thank you. We have your message and answer by email, usually within 1–2 business days.
      </p>
      <Button variant="outline" className="mt-6" onClick={onAgain}>
        Send another message
      </Button>
    </div>
  );
}

/** The contact form (EP-65). `?topic=team` in the address chooses the topic. */
export default function ContactForm() {
  const [params] = useSearchParams();
  const topic = params.get('topic');
  const [sent, setSent] = useState(false);
  const send = useSendContact();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ContactFormValues, unknown, ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      topic: isContactTopic(topic) ? topic : '',
      message: '',
      website: '',
    },
  });

  const onSubmit = async (values: ContactInput) => {
    try {
      await send.mutateAsync(values);
      reset();
      setSent(true);
    } catch (error) {
      applyServerErrorToForm(error, { setError });
    }
  };

  if (sent) return <Sent onAgain={() => setSent(false)} />;

  const field = (name: keyof ContactInput) => ({
    id: name,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
    ...register(name),
  });
  const hasFieldError = Object.keys(errors).some((key) => key !== 'root');

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <FormRootError
        message={send.isError && !hasFieldError ? friendlyMessage(send.error, NOT_SENT) : null}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="firstName" label="First name" error={errors.firstName?.message}>
          <Input
            {...field('firstName')}
            autoComplete="given-name"
            placeholder="Enter your first name"
            className="h-11"
          />
        </Field>
        <Field id="lastName" label="Last name" error={errors.lastName?.message}>
          <Input
            {...field('lastName')}
            autoComplete="family-name"
            placeholder="Enter your last name"
            className="h-11"
          />
        </Field>
      </div>
      <Field id="email" label="Email" error={errors.email?.message}>
        <Input
          {...field('email')}
          type="email"
          autoComplete="email"
          placeholder="Enter your email address"
          className="h-11"
        />
      </Field>
      <Field id="topic" label="How can we help you?" error={errors.topic?.message}>
        <select {...field('topic')} className={cn(BOX, 'h-11')}>
          <option value="" disabled>
            Select a topic
          </option>
          {Object.entries(CONTACT_TOPICS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="message" label="Message" error={errors.message?.message}>
        <textarea
          {...field('message')}
          rows={6}
          placeholder="Enter your message"
          className={cn(BOX, 'resize-y py-3')}
        />
      </Field>
      <div className="hidden" aria-hidden="true">
        <label htmlFor="website">Leave this empty</label>
        <input id="website" tabIndex={-1} autoComplete="off" {...register('website')} />
      </div>
      <div className="flex justify-end">
        <SubmitButton
          isPending={send.isPending}
          pendingLabel="Sending"
          className="h-11 gap-3 pr-5 pl-1.5"
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-background text-foreground">
            <ArrowRight aria-hidden />
          </span>
          Send message
        </SubmitButton>
      </div>
    </form>
  );
}
