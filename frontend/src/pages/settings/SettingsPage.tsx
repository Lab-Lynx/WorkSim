import { useEffect, useState } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import { BadgeCheck, Code, FileText, MailCheck, type LucideIcon } from 'lucide-react';
import { useMe } from '@/hooks/auth/useMe';
import { useGitHubConnection } from '@/hooks/github/useGitHubConnection';
import { useUpdateProfile } from '@/hooks/auth/useUpdateProfile';
import { useChangePassword } from '@/hooks/auth/useChangePassword';
import { useLogoutAll } from '@/hooks/auth/useLogoutAll';
import { useResendVerification } from '@/hooks/auth/useResendVerification';
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning';
import { useToast } from '@/hooks/useToast';
import { applyServerErrorToForm, SERVER_MESSAGES } from '@/lib/api/errors';
import { friendlyMessage } from '@/lib/api/friendly-error';
import {
  updateProfileSchema,
  changePasswordSchema,
  type UpdateProfileInput,
  type ChangePasswordInput,
} from '@/schemas/auth.schemas';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import SectionCard from '@/components/common/SectionCard';
import { ROUTES } from '@/constants';
import { formatDate } from '@/lib/format';
import PasswordInput from '@/components/common/PasswordInput';
import SubmitButton from '@/components/common/SubmitButton';
import FormRootError from '@/components/common/FormRootError';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import PageHeading from '@/components/common/PageHeading';

function initials(name?: string) {
  if (!name) return 'WS';
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function AccountRow({
  icon: Icon,
  title,
  detail,
  children,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-center gap-3">
        <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs break-words text-muted-foreground">
            {detail}
          </p>
        </div>
      </div>
      {children}
    </li>
  );
}

export default function SettingsPage(): React.JSX.Element {
  useDocumentTitle('Settings');
  const meQuery = useMe();
  const github = useGitHubConnection().data;
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();
  const logoutAll = useLogoutAll();
  const resendVerification = useResendVerification();
  const { toast } = useToast();
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const me = meQuery.data;

  const profileForm = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name: me?.name ?? '' },
  });
  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });
  const resetProfile = profileForm.reset;

  useEffect(() => {
    if (me?.name !== undefined) {
      resetProfile({ name: me.name });
    }
  }, [me?.name, resetProfile]);

  const blocker = useUnsavedChangesWarning(
    profileForm.formState.isDirty || passwordForm.formState.isDirty,
  );

  const saveProfile: SubmitHandler<UpdateProfileInput> = async (values) => {
    try {
      const updatedUser = await updateProfile.mutateAsync(values);
      profileForm.reset({ name: updatedUser.name });
      toast.success('Profile updated');
    } catch (error: unknown) {
      applyServerErrorToForm(error, profileForm);
    }
  };

  const savePassword: SubmitHandler<ChangePasswordInput> = async (values) => {
    try {
      await changePassword.mutateAsync(values);
      passwordForm.reset();
      toast.success('Password changed');
    } catch (error: unknown) {
      const mappedError = applyServerErrorToForm(error, passwordForm, 'changePassword');
      if (
        mappedError.status === 400 &&
        mappedError.message === SERVER_MESSAGES.currentPasswordIncorrect
      ) {
        passwordForm.setFocus('currentPassword');
      }
    }
  };

  const handleLogoutAll = async () => {
    setLogoutError(null);
    try {
      await logoutAll.mutateAsync();
      setIsLogoutDialogOpen(false);
    } catch (error: unknown) {
      setLogoutError(friendlyMessage(error, 'We could not log you out everywhere. Please try again.'));
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6">
      <PageHeading>
        Settings
      </PageHeading>

      {meQuery.isPending && (
        <div role="status" aria-label="Loading account details" className="flex items-center space-x-4 animate-pulse">
          <div className="size-12 rounded-full bg-muted" />
          <div className="space-y-2">
            <div className="h-4 w-32 rounded bg-muted" />
            <div className="h-3 w-24 rounded bg-muted" />
          </div>
        </div>
      )}

      <SectionCard title="Profile">
        <div className="flex items-center gap-4">
          <Avatar fallback={initials(me?.name)} className="size-12" />
          <div className="flex flex-col">
            <span className="text-lg font-semibold">{me?.name || 'User'}</span>
            <span className="text-sm text-muted-foreground">{me?.email}</span>
          </div>
        </div>
        <form
          onSubmit={profileForm.handleSubmit(saveProfile)}
          className="space-y-4"
          noValidate
          aria-label="Profile"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="profile-name">Name</Label>
              <Input id="profile-name" autoComplete="name" {...profileForm.register('name')} />
              {profileForm.formState.errors.name && (
                <p className="text-sm text-destructive">
                  {profileForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-email">Email</Label>
              <Input id="profile-email" type="email" value={me?.email ?? ''} readOnly disabled />
              <p className="text-xs text-muted-foreground">
                Contact support to change your email.
              </p>
            </div>
          </div>
          <FormRootError message={profileForm.formState.errors.root?.message} />
          <div className="flex flex-wrap gap-2">
            <SubmitButton
              isPending={updateProfile.isPending}
              pendingLabel="Saving…"
              disabled={!profileForm.formState.isDirty}
            >
              Save profile
            </SubmitButton>
            <Button
              type="button"
              variant="outline"
              onClick={() => profileForm.reset({ name: me?.name ?? '' })}
              disabled={!profileForm.formState.isDirty}
            >
              Cancel
            </Button>
          </div>
        </form>
      </SectionCard>

      <SectionCard title="Account">
        <ul className="divide-y divide-border">
          <AccountRow
            icon={Code}
            title="GitHub"
            detail={github?.githubLogin ? `@${github.githubLogin}` : 'Not connected'}
          >
            <Button asChild variant="outline" size="sm">
              <Link to={ROUTES.GITHUB}>{github?.connected ? 'Manage' : 'Connect'}</Link>
            </Button>
          </AccountRow>
          <AccountRow
            icon={MailCheck}
            title="Email verification"
            detail={
              resendVerification.error?.message ?? resendVerification.message ?? me?.email ?? ''
            }
          >
            {me && !me.emailVerifiedAt ? (
              <Button
                variant="outline"
                size="sm"
                disabled={resendVerification.isPending || resendVerification.isCoolingDown}
                onClick={() => void resendVerification.resend(me.email)}
              >
                {resendVerification.isPending
                  ? 'Sending…'
                  : resendVerification.isCoolingDown
                    ? `Resend in ${resendVerification.cooldownSeconds}s`
                    : 'Resend email'}
              </Button>
            ) : (
              me && <Badge variant="secondary">Verified</Badge>
            )}
          </AccountRow>
          <AccountRow
            icon={BadgeCheck}
            title="Certificate"
            detail="See how far you are, or share it"
          >
            <Button asChild variant="outline" size="sm">
              <Link to={ROUTES.CERTIFICATE}>See progress</Link>
            </Button>
          </AccountRow>
          <AccountRow
            icon={FileText}
            title="Terms and Privacy Policy"
            detail={
              me?.termsVersion
                ? `You accepted version ${me.termsVersion} on ${formatDate(me.termsAcceptedAt)}`
                : 'Not accepted yet'
            }
          >
            <Button asChild variant="outline" size="sm">
              <Link to={ROUTES.TERMS}>Read</Link>
            </Button>
          </AccountRow>
        </ul>
      </SectionCard>

      <SectionCard title="Change password">
        <form
          onSubmit={passwordForm.handleSubmit(savePassword)}
          className="space-y-4"
          noValidate
          aria-label="Change password"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current password</Label>
              <PasswordInput
                id="currentPassword"
                autoComplete="current-password"
                {...passwordForm.register('currentPassword')}
              />
              {passwordForm.formState.errors.currentPassword && (
                <p className="text-sm text-destructive">
                  {passwordForm.formState.errors.currentPassword.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">New password</Label>
              <PasswordInput
                id="newPassword"
                autoComplete="new-password"
                {...passwordForm.register('newPassword')}
              />
              {passwordForm.formState.errors.newPassword && (
                <p className="text-sm text-destructive">
                  {passwordForm.formState.errors.newPassword.message}
                </p>
              )}
            </div>
          </div>
          <FormRootError message={passwordForm.formState.errors.root?.message} />
          <SubmitButton isPending={changePassword.isPending} pendingLabel="Changing password…">
            Change password
          </SubmitButton>
        </form>
      </SectionCard>

      <SectionCard title="Sessions">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            Log out on every computer and phone, also on this one.
          </p>
          <Button type="button" variant="destructive" onClick={() => setIsLogoutDialogOpen(true)}>
            Log out everywhere
          </Button>
        </div>
      </SectionCard>

      <ConfirmDialog
        open={isLogoutDialogOpen}
        onOpenChange={(open) => {
          setIsLogoutDialogOpen(open);
          if (!open) setLogoutError(null);
        }}
        title="Log out everywhere?"
        description="This will end your session on all devices."
        confirmLabel="Log out everywhere"
        cancelLabel="Stay signed in"
        destructive
        isPending={logoutAll.isPending}
        errorMessage={logoutError}
        onConfirm={() => void handleLogoutAll()}
      />

      <ConfirmDialog
        open={blocker.isBlocked}
        onOpenChange={(open) => {
          if (!open) blocker.cancelLeave();
        }}
        title="Unsaved changes"
        description="You have unsaved changes."
        confirmLabel="Leave"
        cancelLabel="Stay"
        onConfirm={() => blocker.confirmLeave()}
      />
    </div>
  );
}
