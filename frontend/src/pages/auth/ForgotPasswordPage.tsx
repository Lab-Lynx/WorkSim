import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@/schemas/auth.schemas';
import { useForgotPassword } from '@/hooks/auth/useForgotPassword';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyServerErrorToForm } from '@/lib/api/errors';
import { ROUTES } from '@/constants';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import FormRootError from '@/components/common/FormRootError';
import { AuthHeading, AuthSubmitButton, AuthSwitch } from '@/features/auth/components/AuthParts';

export default function ForgotPasswordPage(): React.JSX.Element {
    useDocumentTitle('Forgot password');

    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const forgotPassword = useForgotPassword();

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm<ForgotPasswordInput>({
        resolver: zodResolver(forgotPasswordSchema),
        mode: 'onSubmit',
        reValidateMode: 'onChange',
    });

    const onSubmit = async (values: ForgotPasswordInput) => {
        try {
            const response = await forgotPassword.mutateAsync(values);
            // Success view shows the server message unchanged with no wording hinting if the account exists
            setSuccessMessage(response.message);
        } catch (err: unknown) {
            applyServerErrorToForm(err, { setError });
        }
    };

    return (
        <div className="flex flex-col">
            <AuthHeading title="Forgot password">
                {!successMessage &&
                    "Enter your email address and we'll send you a link to reset your password."}
            </AuthHeading>

            {successMessage ? (
                <div className="flex flex-col gap-4">
                    <div
                        role="status"
                        className="rounded-lg border border-border bg-muted p-4 text-sm font-medium text-foreground"
                    >
                        {successMessage}
                    </div>
                    <AuthSwitch to={ROUTES.LOGIN}>Back to log in</AuthSwitch>
                </div>
            ) : (
                <>
                    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                autoComplete="email"
                                placeholder="jane@example.com"
                                disabled={forgotPassword.isPending}
                                aria-describedby={errors.email ? 'email-error' : undefined}
                                aria-invalid={errors.email ? 'true' : 'false'}
                                {...register('email')}
                            />
                            {errors.email && (
                                <p id="email-error" className="text-xs text-destructive">
                                    {errors.email.message}
                                </p>
                            )}
                        </div>

                        <FormRootError message={errors.root?.message} />

                        <AuthSubmitButton
                            isPending={forgotPassword.isPending}
                            pendingLabel="Sending reset link…"
                        >
                            Send reset link
                        </AuthSubmitButton>
                    </form>

                    <AuthSwitch to={ROUTES.LOGIN}>Back to log in</AuthSwitch>
                </>
            )}
        </div>
    );
}
