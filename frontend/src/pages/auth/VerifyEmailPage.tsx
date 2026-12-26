import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useVerifyEmail } from '@/hooks/auth/useVerifyEmail';
import { useResendVerification } from '@/hooks/auth/useResendVerification';
import { useMe } from '@/hooks/auth/useMe';
import {
    AuthHeading,
    AuthPrimaryLink,
    AuthSubmitButton,
    AuthSwitch,
} from '@/features/auth/components/AuthParts';
import { mapApiError } from '@/lib/api/errors';
import { ROUTES } from '@/constants';

export function VerifyEmailPage() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token');
    const paramEmail = searchParams.get('email') || '';

    const { data: meUser } = useMe();
    const { mutateAsync: verifyEmail, isPending: isVerifying } = useVerifyEmail();
    const {
        resend,
        isPending: isResending,
        isCoolingDown,
        cooldownSecondsLeft,
        message: resendSuccessMessage,
        error: resendError,
    } = useResendVerification();

    const [emailInput, setEmailInput] = useState<string | null>(null);
    const displayedEmail = emailInput ?? (paramEmail || meUser?.email || '');
    const [verificationSuccess, setVerificationSuccess] = useState(false);
    const [verificationError, setVerificationError] = useState<string | null>(null);

    const verifiedTokenRef = useRef<string | null>(null);

    useEffect(() => {
        if (!token || verifiedTokenRef.current === token) {
            return;
        }

        verifiedTokenRef.current = token;

        verifyEmail({ token })
            .then(() => {
                setVerificationSuccess(true);
                setVerificationError(null);
            })
            .catch((err: unknown) => {
                const message =
                    (err as { message?: string })?.message ||
                    (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                    mapApiError(err).message ||
                    'Verification failed or link expired.';

                setVerificationError(message);
                setVerificationSuccess(false);
            });
    }, [token, verifyEmail]);

    const handleResend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!displayedEmail.trim()) return;
        await resend(displayedEmail.trim());
    };

    return (
        <div className="space-y-6">
            {token && isVerifying && (
                <div role="status">
                    <Loader2 className="mb-4 size-8 animate-spin text-brand" aria-hidden />
                    <AuthHeading title="Verifying your email…">
                        Please wait while we confirm your email address.
                    </AuthHeading>
                </div>
            )}

            {verificationSuccess && (
                <div>
                    <CheckCircle2 className="mb-4 size-10 text-brand" aria-hidden />
                    <AuthHeading title="Email verified">
                        Your email address has been verified successfully. You can now access all features.
                    </AuthHeading>
                    <AuthPrimaryLink to={meUser ? ROUTES.DASHBOARD : ROUTES.LOGIN}>
                        {meUser ? 'Go to dashboard' : 'Go to login'}
                    </AuthPrimaryLink>
                </div>
            )}

            {(!token || verificationError || (!isVerifying && !verificationSuccess)) && (
                <div className="space-y-5">
                    <AuthHeading title="Verify your email">
                        We&apos;ve sent a verification link to your email. Click the link to verify, or
                        request a new link below.
                    </AuthHeading>

                    {verificationError && (
                        <div className="rounded-lg border border-destructive/50 p-4 text-destructive flex items-start gap-3 bg-destructive/5">
                            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                            <div className="text-sm">
                                <p className="font-semibold">Verification Error</p>
                                <p>{verificationError}</p>
                            </div>
                        </div>
                    )}

                    {resendError && (
                        <div className="rounded-lg border border-destructive/50 p-4 text-destructive flex items-start gap-3 bg-destructive/5">
                            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                            <div className="text-sm">
                                <p className="font-semibold">Resend Failed</p>
                                <p>{resendError.message}</p>
                            </div>
                        </div>
                    )}

                    {resendSuccessMessage && (
                        <div className="rounded-lg border border-border p-4 text-foreground flex items-start gap-3 bg-muted">
                            <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                            <div className="text-sm">
                                <p className="font-semibold">Success</p>
                                <p>{resendSuccessMessage}</p>
                            </div>
                        </div>
                    )}

                    <form onSubmit={handleResend} className="space-y-4">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="resend-email">Email address</Label>
                            <Input
                                id="resend-email"
                                type="email"
                                placeholder="name@example.com"
                                value={displayedEmail}
                                onChange={(e) => setEmailInput(e.target.value)}
                                required
                                disabled={isResending}
                            />
                        </div>

                        <AuthSubmitButton
                            isPending={isResending}
                            pendingLabel="Sending…"
                            disabled={isCoolingDown || !displayedEmail.trim()}
                        >
                            {isCoolingDown
                                ? `Resend in ${cooldownSecondsLeft}s`
                                : 'Resend verification email'}
                        </AuthSubmitButton>
                    </form>

                    <AuthSwitch to={ROUTES.LOGIN}>Back to log in</AuthSwitch>
                </div>
            )}
        </div>
    );
}

export default VerifyEmailPage;
