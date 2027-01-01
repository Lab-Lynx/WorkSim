import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { registerSchema, type RegisterInput } from '@/schemas/auth.schemas';
import { useRegister } from '@/hooks/auth/useRegister';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyServerErrorToForm } from '@/lib/api/errors';
import { ROUTES } from '@/constants';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PasswordInput from '@/components/common/PasswordInput';
import FormRootError from '@/components/common/FormRootError';
import { AuthHeading, AuthSubmitButton, AuthSwitch } from '@/features/auth/components/AuthParts';
import { SocialSignIn } from '@/features/auth/components/SocialSignIn';

export default function RegisterPage(): React.JSX.Element {
  useDocumentTitle('Create account');

  const navigate = useNavigate();
  const register = useRegister();

  const {
    register: registerField,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  const onSubmit = async (values: RegisterInput) => {
    try {
      await register.mutateAsync(values);
      navigate(`${ROUTES.VERIFY_EMAIL}?email=${encodeURIComponent(values.email)}`, { replace: true });
    } catch (err: unknown) {
      const ui = applyServerErrorToForm(err, { setError }, 'register');
      if (ui.status === 409) {
        setFocus('email');
      }
    }
  };

  return (
    <div className="flex flex-col">
      <AuthHeading title="Create your account">Enter your details to get started.</AuthHeading>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            type="text"
            autoComplete="name"
            placeholder="Jane Doe"
            disabled={register.isPending}
            aria-describedby={errors.name ? 'name-error' : undefined}
            aria-invalid={errors.name ? 'true' : 'false'}
            {...registerField('name')}
          />
          {errors.name && (
            <p id="name-error" className="text-xs text-destructive">
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="jane@example.com"
            disabled={register.isPending}
            aria-describedby={errors.email ? 'email-error' : undefined}
            aria-invalid={errors.email ? 'true' : 'false'}
            {...registerField('email')}
          />
          {errors.email && (
            <p id="email-error" className="text-xs text-destructive">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            placeholder="••••••••"
            disabled={register.isPending}
            aria-describedby={errors.password ? 'password-error' : 'password-hint'}
            aria-invalid={errors.password ? 'true' : 'false'}
            {...registerField('password')}
          />
          <p id="password-hint" className="text-xs text-muted-foreground">
            At least 12 characters
          </p>
          {errors.password && (
            <p id="password-error" className="text-xs text-destructive">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <input
              id="acceptTerms"
              type="checkbox"
              className="mt-0.5 size-4 shrink-0 accent-[#e07a4b]"
              disabled={register.isPending}
              aria-describedby={errors.acceptTerms ? 'accept-terms-error' : undefined}
              aria-invalid={errors.acceptTerms ? 'true' : 'false'}
              {...registerField('acceptTerms')}
            />
            <label htmlFor="acceptTerms" className="text-sm text-muted-foreground">
              I agree to the{' '}
              <Link to={ROUTES.TERMS} target="_blank" className="text-foreground underline">
                Terms
              </Link>{' '}
              and the{' '}
              <Link to={ROUTES.PRIVACY} target="_blank" className="text-foreground underline">
                Privacy Policy
              </Link>
            </label>
          </div>
          {errors.acceptTerms && (
            <p id="accept-terms-error" className="text-xs text-destructive">
              {errors.acceptTerms.message}
            </p>
          )}
        </div>

        <FormRootError message={errors.root?.message} />

        <AuthSubmitButton
          isPending={register.isPending}
          pendingLabel="Creating account…"
        >
          Register
        </AuthSubmitButton>
      </form>

      <SocialSignIn />

      <AuthSwitch text="Already have an account?" to={ROUTES.LOGIN}>
        Log in
      </AuthSwitch>
    </div>
  );
}
