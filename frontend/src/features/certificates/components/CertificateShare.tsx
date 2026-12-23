import { Printer } from 'lucide-react';
import { CopyButton } from '@/components/common/CopyButton';
import { Button } from '@/components/ui/button';
import { getLinkedInUrl } from '@/lib/certificate-share';
import type { MyCertificate } from '@/types';

export function PrintButton(): React.JSX.Element {
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
      <Printer className="size-4" aria-hidden="true" />
      Print or save as PDF
    </Button>
  );
}

export default function CertificateShare({
  certificate,
}: {
  certificate: Pick<MyCertificate, 'url' | 'issuedAt'>;
}): React.JSX.Element {
  return (
    <div role="group" aria-label="Share your certificate" className="flex flex-wrap gap-2">
      <CopyButton text={certificate.url} label="Copy link" />
      <PrintButton />
      <Button asChild size="sm">
        <a href={getLinkedInUrl(certificate)} target="_blank" rel="noopener noreferrer">
          Add to LinkedIn
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </Button>
    </div>
  );
}
