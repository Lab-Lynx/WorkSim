import { BadgeCheck, Ban } from 'lucide-react';
import { RUBRIC_CATEGORIES } from '@/config/rubric';
import { formatDate, formatScore } from '@/lib/format';
import type { PublicCertificate } from '@/types';
import { BrandLogo } from '@/components/common/BrandLogo';

const list = (values: string[]) => values.join(', ');

/** The same card for the owner, for visitors, and on paper. It has no email and no repository. */
export default function CertificateCard({
  certificate,
}: {
  certificate: PublicCertificate;
}): React.JSX.Element {
  const isValid = certificate.status === 'valid';
  const StatusIcon = isValid ? BadgeCheck : Ban;

  return (
    <article
      aria-label="Certificate"
      className="print-area flex flex-col gap-8 rounded-2xl border border-border bg-card p-6 text-card-foreground sm:p-10"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <BrandLogo tone="light" />
        <p
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${isValid ? 'border-border' : 'border-destructive text-destructive'}`}
        >
          <StatusIcon className="size-4" aria-hidden="true" />
          {isValid ? 'Valid' : `Revoked on ${formatDate(certificate.revokedAt)}`}
        </p>
      </header>

      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">WorkSim Practice Certificate</p>
        <h2 className="font-heading text-4xl leading-tight tracking-tight break-words sm:text-5xl">
          {certificate.displayName}
        </h2>
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
          completed {certificate.taskCount} practice tasks on WorkSim with an average score of{' '}
          {formatScore(Number(certificate.averageScore))}%. Issued on {formatDate(certificate.issuedAt)}.
        </p>
      </div>

      <section aria-label="Average scores" className="flex flex-col gap-4">
        <h3 className="text-sm font-semibold">Average scores</h3>
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {RUBRIC_CATEGORIES.map(({ key, label }) => {
            const score = certificate.rubricAverages[key];
            return (
              <div key={key} className="flex flex-wrap justify-between gap-x-4 gap-y-1.5 text-sm">
                <dt>{label}</dt>
                <dd className="font-medium">{formatScore(Number(score))}%</dd>
                <div aria-hidden="true" className="h-1.5 w-full rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${score}%` }} />
                </div>
              </div>
            );
          })}
        </dl>
      </section>

      <dl className="grid gap-6 text-sm sm:grid-cols-2">
        {certificate.concepts.length > 0 && (
          <div>
            <dt className="mb-1 font-semibold">Practiced</dt>
            <dd className="text-muted-foreground">{list(certificate.concepts)}</dd>
          </div>
        )}
        {certificate.stacks.length > 0 && (
          <div>
            <dt className="mb-1 font-semibold">Tools</dt>
            <dd className="text-muted-foreground">{list(certificate.stacks)}</dd>
          </div>
        )}
      </dl>

      <section aria-label="Tasks" className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Tasks</h3>
        <ol className="divide-y divide-border border-y border-border text-sm">
          {certificate.tasks.map((task, index) => (
            <li
              key={`${index}-${task.title}`}
              className="flex items-baseline justify-between gap-4 py-2.5 break-inside-avoid"
            >
              <span className="min-w-0 break-words">
                {task.title}
                {task.tier !== null && (
                  <span className="text-muted-foreground"> · Level {task.tier}</span>
                )}
              </span>
              <span className="shrink-0 font-medium">{task.score}%</span>
            </li>
          ))}
        </ol>
      </section>

      <p className="text-xs leading-relaxed text-muted-foreground">{certificate.disclaimer}</p>
    </article>
  );
}
