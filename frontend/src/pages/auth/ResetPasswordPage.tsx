import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { resetPasswordSchema, type ResetPasswordInput } from '@/schemas/auth.schemas';
import { useResetPassword } from '@/hooks/auth/useResetPassword';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyServerErrorToForm, SERVER_MESSAGES } from '@/lib/api/errors';
import { ROUTES } from '@/constants';
import { Label } from '@/components/ui/label';
import PasswordInput from '@/components/common/PasswordInput';
import FormRootError from '@/components/common/FormRootError';
import {
    AuthHeading,
    AuthPrimaryLink,
    AuthSubmitButton,
    AuthSwitch,
} from '@/features/auth/components/AuthParts';

export default function ResetPasswordPage(): React.JSX.Element {
    useDocumentTitle('Reset password');

    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token');

    const [isTokenInvalid, setIsTokenInvalid] = useState(!token);

    const resetPassword = useResetPassword();

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm<ResetPasswordInput>({
        resolver: zodResolver(resetPasswordSchema),
        mode: 'onSubmit',
        reValidateMode: 'onChange',
    });

    const onSubmit = async (values: ResetPasswordInput) => {
        if (!token) {
            setIsTokenInvalid(true);
            return;
        }

        try {
            await resetPassword.mutateAsync({
                token,
                newPassword: values.newPassword,
            });

            navigate(ROUTES.LOGIN, {
                replace: true,
                state: { notice: 'password_reset' },
            });
        } catch (err: unknown) {
            const ui = applyServerErrorToForm(err, { setError }, 'resetPassword');
            if (
                ui.status === 410 ||
                ui.action === 'request_new_link' ||
                (ui.status === 400 && ui.message === SERVER_MESSAGES.invalidResetLink)
            ) {
                setIsTokenInvalid(true);
            }
        }
    };

    if (isTokenInvalid || !token) {
        return (
            <div className="flex flex-col">
                <AuthHeading title="Invalid or expired link">
                    This password reset link is invalid or has expired. Please request a new one.
                </AuthHeading>
                <AuthPrimaryLink to={ROUTES.FORGOT_PASSWORD}>Request a new link</AuthPrimaryLink>
            </div>
        );
    }

    return (
        <div className="flex flex-col">
            <AuthHeading title="Set a new password">Please enter your details.</AuthHeading>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                    <Label htmlFor="newPassword">New password</Label>
                    <PasswordInput
                        id="newPassword"
                        autoComplete="new-password"
                        placeholder="••••••••"
                        disabled={resetPassword.isPending}
                        aria-describedby={errors.newPassword ? 'newPassword-error' : undefined}
                        aria-invalid={errors.newPassword ? 'true' : 'false'}
                        {...register('newPassword')}
                    />
                    {errors.newPassword && (
                        <p id="newPassword-error" className="text-xs text-destructive">
                            {errors.newPassword.message}
                        </p>
                    )}
                </div>

                <div className="flex flex-col gap-2">
                    <Label htmlFor="confirmPassword">Confirm password</Label>
                    <PasswordInput
                        id="confirmPassword"
                        autoComplete="new-password"
                        placeholder="••••••••"
                        disabled={resetPassword.isPending}
                        aria-describedby={errors.confirmPassword ? 'confirmPassword-error' : undefined}
                        aria-invalid={errors.confirmPassword ? 'true' : 'false'}
                        {...register('confirmPassword')}
                    />
                    {errors.confirmPassword && (
                        <p id="confirmPassword-error" className="text-xs text-destructive">
                            {errors.confirmPassword.message}
                        </p>
                    )}
                </div>

                <FormRootError message={errors.root?.message} />

                <AuthSubmitButton
                    isPending={resetPassword.isPending}
                    pendingLabel="Saving password…"
                >
                    Set new password
                </AuthSubmitButton>
            </form>

            <AuthSwitch text="Remembered your password?" to={ROUTES.LOGIN}>
                Log in
            </AuthSwitch>
        </div>
    );
}
