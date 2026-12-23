import { Link } from 'react-router-dom';
import ErrorState from '@/components/common/ErrorState';
import PageHeading from '@/components/common/PageHeading';
import { ROUTES } from '@/constants';
import CertificateCard from '@/features/certificates/components/CertificateCard';
import CertificateProgress from '@/features/certificates/components/CertificateProgress';
import CertificateShare from '@/features/certificates/components/CertificateShare';
import { useCertificateEligibility } from '@/features/certificates/hooks/useCertificateEligibility';
import { useMyCertificate } from '@/features/certificates/hooks/useMyCertificate';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { friendlyMessage } from '@/lib/api/friendly-error';

export default function CertificatePage(): React.JSX.Element {
  useDocumentTitle('Certificate');
  const certificate = useMyCertificate();
  const eligibility = useCertificateEligibility();
  const failed = [certificate, eligibility].filter((query) => query.isError);

  const renderContent = () => {
    if (certificate.data) {
      return (
        <>
          {certificate.data.status === 'valid' && (
            <CertificateShare certificate={certificate.data} />
          )}
          <CertificateCard certificate={certificate.data} />
        </>
      );
    }
    // Without the certificate we cannot know which part to show, so both must be here.
    if (failed.length > 0) {
      return (
        <ErrorState
          message={friendlyMessage(failed[0].error, 'We could not load your certificate.')}
          onRetry={() => failed.forEach((query) => void query.refetch())}
        />
      );
    }
    if (certificate.isPending || !eligibility.data) {
      return (
        <div
          role="status"
          aria-label="Loading certificate"
          className="h-72 animate-pulse rounded-2xl bg-muted"
        />
      );
    }
    return (
      <>
        <CertificateProgress eligibility={eligibility.data} />
        {!eligibility.data.eligible && (
          <p className="text-sm text-muted-foreground">
            Every finished ticket counts.{' '}
            <Link to={ROUTES.DASHBOARD} className="text-foreground underline underline-offset-4">
              Go to your next ticket
            </Link>
          </p>
        )}
      </>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeading description="A public page that shows the practice work you completed.">
        Certificate
      </PageHeading>
      {renderContent()}
    </div>
  );
}
