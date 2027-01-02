import { Link, useParams } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import ErrorState from '@/components/common/ErrorState';
import PageHeading from '@/components/common/PageHeading';
import { ROUTES } from '@/constants';
import CertificateCard from '@/features/certificates/components/CertificateCard';
import { PrintButton } from '@/features/certificates/components/CertificateShare';
import { usePublicCertificate } from '@/features/certificates/hooks/usePublicCertificate';
import { useSeo } from '@/hooks/useSeo';
import { PAGE_SEO } from '@/config/seo';
import { friendlyMessage } from '@/lib/api/friendly-error';

/** PG-19. Anybody can open it, without an account. */
export default function PublicCertificatePage(): React.JSX.Element {
  useSeo(PAGE_SEO.verifyCertificate);
  const { publicId = '' } = useParams();
  const certificate = usePublicCertificate(publicId);
  const isUnknown = certificate.error?.status === 404 || certificate.error?.status === 400;

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 py-5">
        <Link to={ROUTES.HOME} aria-label="WorkSim home">
          <BrandLogo tone="light" />
        </Link>
        <Link to={ROUTES.HOME} className="text-sm underline underline-offset-4">
          What is WorkSim?
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 pb-16">
        {certificate.data ? (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <PageHeading>Certificate of {certificate.data.displayName}</PageHeading>
              <PrintButton />
            </div>
            {certificate.data.status === 'revoked' && (
              <p role="status" className="rounded-xl border border-destructive p-4 text-sm">
                WorkSim revoked this certificate. It is not valid anymore.
              </p>
            )}
            <CertificateCard certificate={certificate.data} />
          </>
        ) : isUnknown ? (
          <PageHeading description="Check the link. A small typing mistake is enough.">
            We did not find this certificate
          </PageHeading>
        ) : certificate.isError ? (
          <ErrorState
            message={friendlyMessage(certificate.error, 'We could not load this certificate.')}
            onRetry={() => void certificate.refetch()}
          />
        ) : (
          <div
            role="status"
            aria-label="Loading certificate"
            className="h-96 animate-pulse rounded-2xl bg-muted"
          />
        )}
      </main>
    </div>
  );
}
