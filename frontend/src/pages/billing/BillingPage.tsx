import { useCallback, useState } from 'react';
import { Check } from 'lucide-react';
import ErrorState from '@/components/common/ErrorState';
import FormRootError from '@/components/common/FormRootError';
import SectionCard from '@/components/common/SectionCard';
import PageHeading from '@/components/common/PageHeading';
import { SUPPORT_EMAIL } from '@/config/app.config';
import { PLAN } from '@/constants';
import { BILLING_TEXT, PLAN_FEATURES } from '@/content/billing';
import BillingSteps from '@/features/payments/components/BillingSteps';
import PassStatusCard from '@/features/payments/components/PassStatusCard';
import PaymentHistory from '@/features/payments/components/PaymentHistory';
import PaymentIntentCard from '@/features/payments/components/PaymentIntentCard';
import PaymentMethodPicker from '@/features/payments/components/PaymentMethodPicker';
import PaymentStatusNotice from '@/features/payments/components/PaymentStatusNotice';
import ReferenceForm, {
  type ReferenceFormProps,
} from '@/features/payments/components/ReferenceForm';
import { useCreateIntent } from '@/features/payments/hooks/useCreateIntent';
import { useCurrentIntent } from '@/features/payments/hooks/useCurrentIntent';
import { usePaymentInfo } from '@/features/payments/hooks/usePaymentInfo';
import { useVerifyPayment } from '@/features/payments/hooks/useVerifyPayment';
import { useMe } from '@/hooks/auth/useMe';
import { usePayments } from '@/hooks/billing/usePayments';
import { useSubscription } from '@/hooks/billing/useSubscription';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ERROR_CODES, getErrorCodeInfo } from '@/lib/api/error-codes';
import type { ApiError } from '@/lib/api/errors';
import { friendlyMessage } from '@/lib/api/friendly-error';
import { getBillingView } from '@/lib/billing-view';
import { formatAmount } from '@/lib/format';
import type { PaymentIntent, UUID } from '@/types';

function Loading({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="h-20 w-full animate-pulse rounded-xl bg-muted"
    />
  );
}

function verifyError(error: ApiError | null): ReferenceFormProps['error'] {
  if (!error) return null;
  if (error.kind === 'timeout') return { message: BILLING_TEXT.timeout, target: 'banner' };
  const target = getErrorCodeInfo(error.code)?.target ?? (error.status === 422 ? 'field' : 'banner');
  return { message: friendlyMessage(error, 'We could not check your payment. Please try again.'), target };
}

export function BillingPage(): React.JSX.Element {
  useDocumentTitle('Billing');

  const me = useMe();
  const info = usePaymentInfo();
  const intentQuery = useCurrentIntent();
  const subscription = useSubscription();
  const payments = usePayments();
  const createIntent = useCreateIntent();
  const verifyPayment = useVerifyPayment();

  const [isRenewing, setIsRenewing] = useState(false);
  // The server stops sending a request when it expires. Keep it, so the user can still read why.
  const [expiredIntent, setExpiredIntent] = useState<PaymentIntent | null>(null);

  const intent = intentQuery.data ?? expiredIntent;
  const view = getBillingView({
    info: info.data,
    intent,
    subscription: subscription.data,
    payments: payments.data,
    emailVerified: Boolean(me.data?.emailVerifiedAt),
    isVerifying: verifyPayment.isPending,
    lastResult: verifyPayment.data?.state ?? null,
  });
  const isPaying = view.kind === 'open_intent' || view.kind === 'verifying';
  const showsPicker =
    ['no_pass', 'unverified', 'expired_intent', 'rejected'].includes(view.kind) ||
    (view.kind === 'active_pass' && isRenewing);

  const handleExpire = useCallback(() => {
    if (intentQuery.data) setExpiredIntent(intentQuery.data);
    void intentQuery.refetch();
  }, [intentQuery]);

  const sendReference = (open: PaymentIntent, reference: string) => {
    verifyPayment.mutate(
      { intentId: open.id, reference },
      {
        onError: ({ code }) => {
          // The server's clock decides. Our clock can be wrong, or the page was asleep.
          if (code === ERROR_CODES.INTENT_EXPIRED) {
            setExpiredIntent({ ...open, expiresAt: new Date().toISOString() });
          }
        },
      }
    );
  };

  const startPayment = (method: PaymentIntent['method'], payeeAccountId: UUID | null) => {
    verifyPayment.reset();
    createIntent.mutate(
      { method, payeeAccountId },
      {
        onSuccess: () => {
          setExpiredIntent(null);
          // The open request is on the page now. When it is gone, the pay buttons must not come
          // back by themselves, or a user could pay twice.
          setIsRenewing(false);
        },
      }
    );
  };

  const renderPayment = () => {
    if (info.isPending || intentQuery.isPending || me.isPending) {
      return <Loading label="Loading payment" />;
    }
    if (info.isError || intentQuery.isError) {
      return (
        <ErrorState
          message={friendlyMessage(
            info.error ?? intentQuery.error,
            'We could not load the payment details.'
          )}
          onRetry={() => {
            if (info.isError) void info.refetch();
            if (intentQuery.isError) void intentQuery.refetch();
          }}
          retryLabel="Retry payment"
        />
      );
    }

    return (
      <>
        {view.kind === 'succeeded' && (
          <PaymentStatusNotice kind="succeeded" passEndsAt={view.passEndsAt} />
        )}
        {view.kind === 'under_review' && <PaymentStatusNotice kind="under_review" />}
        {view.kind === 'expired_intent' && <PaymentStatusNotice kind="expired" />}
        {view.kind === 'rejected' && (
          <PaymentStatusNotice
            kind="rejected"
            reviewNote={view.rejectedPayment?.reviewNote ?? null}
          />
        )}

        {(showsPicker || isPaying) && (
          <BillingSteps
            current={view.kind === 'verifying' ? 'check' : isPaying ? 'send' : 'method'}
          />
        )}
        {showsPicker && (
          <div id="pay-again" className="flex flex-col gap-3 scroll-mt-24">
            <FormRootError
              message={
                createIntent.error
                  ? friendlyMessage(
                      createIntent.error,
                      'We could not open a payment request. Please try again.'
                    )
                  : null
              }
            />
            <PaymentMethodPicker
              methods={info.data.methods}
              pendingMethod={createIntent.isPending ? createIntent.variables.method : null}
              disabledReason={view.canPay ? null : BILLING_TEXT.unverified}
              onChoose={startPayment}
            />
          </div>
        )}
        {isPaying && intent && (
          <>
            <PaymentIntentCard intent={intent} onExpire={handleExpire} />
            <ReferenceForm
              isPending={verifyPayment.isPending}
              error={verifyError(verifyPayment.error)}
              onSubmit={(reference) => sendReference(intent, reference)}
            />
            {view.kind === 'verifying' && <PaymentStatusNotice kind="verifying" />}
          </>
        )}
      </>
    );
  };

  const hasPaymentSection = view.kind !== 'active_pass' || isRenewing;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6">
      <PageHeading>Billing</PageHeading>

      <SectionCard title={`${PLAN.NAME} plan`}>
        {info.data?.price && (
          <div className="-mt-3">
            <p className="text-xs text-muted-foreground">One payment, no automatic renewal</p>
            <p className="font-heading text-[42px] leading-tight tracking-[-0.025em]">
              {formatAmount(info.data.price, info.data.currency)}
              <span className="ml-2 font-sans text-sm tracking-normal text-muted-foreground">
                for {info.data.durationDays} days
              </span>
            </p>
          </div>
        )}
        <ul className="grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
          {PLAN_FEATURES.map((feature) => (
            <li key={feature} className="flex items-start gap-2.5 text-sm">
              <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="text-pretty text-muted-foreground">{feature}</span>
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard title="Subscription">
        {info.data ? (
          <PassStatusCard
            info={info.data}
            onRenew={
              view.kind === 'active_pass' && !isRenewing ? () => setIsRenewing(true) : null
            }
          />
        ) : info.isError ? (
          <ErrorState
            message={friendlyMessage(info.error, 'We could not load your pass.')}
            onRetry={() => void info.refetch()}
            retryLabel="Retry pass"
          />
        ) : (
          <Loading label="Loading pass" />
        )}
      </SectionCard>

      {hasPaymentSection && (
        <SectionCard title={info.data?.activePassEndsAt ? 'Renew your pass' : 'Get a pass'}>{renderPayment()}</SectionCard>
      )}

      <SectionCard title="Payment history">
        {payments.isPending ? (
          <Loading label="Loading payment history" />
        ) : payments.isError ? (
          <ErrorState
            message={friendlyMessage(payments.error, 'We could not load your payment history.')}
            onRetry={() => void payments.refetch()}
            retryLabel="Retry payments"
          />
        ) : (
          <PaymentHistory payments={payments.data} />
        )}
      </SectionCard>

      <p className="text-center text-sm text-muted-foreground">
        A problem with a payment? Email{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-foreground underline">
          {SUPPORT_EMAIL}
        </a>
      </p>
    </div>
  );
}

export default BillingPage;
